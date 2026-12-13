import { NextResponse } from 'next/server';
import { supabaseAdmin, OrderStatus, PaymentMethod, PaymentStatus } from '@villex/supabase';

export const dynamic = 'force-dynamic';

const QUERY_TIMEOUT_MS = 8000;

interface AuthSuccess {
  vendor: any;
  user: any;
}

interface AuthError {
  errorResponse: NextResponse;
}

type AuthResult = AuthSuccess | AuthError;

const vendorAuthCache = new Map<string, { user: any; vendor: any; timestamp: number }>();
const AUTH_CACHE_TTL_MS = 20 * 1000;

// In-process lock to serialize concurrent updates per order
const orderProcessingLocks = new Map<string, Promise<void>>();

async function withOrderProcessingLock<T>(orderKey: string, fn: () => Promise<T>): Promise<T> {
  while (orderProcessingLocks.has(orderKey)) {
    try {
      await orderProcessingLocks.get(orderKey);
    } catch {
      // Ignore previous lock failures
    }
  }
  let release: () => void = () => {};
  const lockPromise = new Promise<void>((resolve) => {
    release = resolve;
  });
  orderProcessingLocks.set(orderKey, lockPromise);
  try {
    return await fn();
  } finally {
    orderProcessingLocks.delete(orderKey);
    release();
  }
}

/**
 * Strict vendor authentication helper:
 * - Requires a valid Supabase JWT in the Authorization header.
 * - Verifies the token using supabaseAdmin.auth.getUser(token).
 * - Rejects missing, invalid, or expired tokens with HTTP 401.
 * - Resolves the vendor record EXCLUSIVELY via vendors.owner_id = user.id.
 * - Rejects authenticated users without a vendor store record with HTTP 403.
 * - Rejects inactive vendors with HTTP 403.
 */
async function authenticateVendor(request: Request): Promise<AuthResult> {
  const authHeader =
    request.headers.get('authorization') ||
    request.headers.get('x-forwarded-authorization') ||
    request.headers.get('x-vendor-token') ||
    request.headers.get('x-supabase-auth');

  if (!authHeader || !authHeader.trim()) {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: 'Unauthorized: Missing or malformed Authorization header' },
        { status: 401 }
      ),
    };
  }

  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: 'Unauthorized: Bearer token is empty' },
        { status: 401 }
      ),
    };
  }

  const cachedAuth = vendorAuthCache.get(token);
  if (cachedAuth && Date.now() - cachedAuth.timestamp < AUTH_CACHE_TTL_MS) {
    return { vendor: cachedAuth.vendor, user: cachedAuth.user };
  }

  try {
    const { data: userData, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !userData?.user) {
      return {
        errorResponse: NextResponse.json(
          { success: false, error: `Unauthorized: Invalid or expired token (${authError?.message || 'Authentication failed'})` },
          { status: 401 }
        ),
      };
    }

    const user = userData.user;

    const { data: vendor, error: vendorError } = await supabaseAdmin
      .from('vendors')
      .select('*')
      .eq('owner_id', user.id)
      .maybeSingle();

    if (vendorError) {
      console.error('Database error resolving vendor by owner_id:', vendorError);
      return {
        errorResponse: NextResponse.json(
          { success: false, error: 'Internal server error resolving vendor account' },
          { status: 500 }
        ),
      };
    }

    if (!vendor) {
      return {
        errorResponse: NextResponse.json(
          { success: false, error: 'Forbidden: No registered vendor profile associated with this account' },
          { status: 403 }
        ),
      };
    }

    if (vendor.status !== 'ACTIVE') {
      return {
        errorResponse: NextResponse.json(
          { success: false, error: `Forbidden: Vendor account is ${vendor.status || 'INACTIVE'}` },
          { status: 403 }
        ),
      };
    }

    vendorAuthCache.set(token, { vendor, user, timestamp: Date.now() });
    return { vendor, user };
  } catch (err: any) {
    console.error('Unexpected vendor auth verification exception:', err);
    return {
      errorResponse: NextResponse.json(
        { success: false, error: 'Unauthorized: Authentication service error' },
        { status: 401 }
      ),
    };
  }
}

export async function GET(request: Request) {
  const auth = await authenticateVendor(request);
  if ('errorResponse' in auth) {
    return auth.errorResponse;
  }
  const vendor = auth.vendor;

  try {
    const queryPromise = (async () => {
      // 1. Fetch order items owned by this vendor
      const { data: vendorItems, error: itemsErr } = await supabaseAdmin
        .from('order_items')
        .select(`
          id,
          order_id,
          variant_id,
          vendor_id,
          product_name,
          variant_sku,
          unit_price,
          quantity,
          subtotal,
          commission_fee,
          status
        `)
        .eq('vendor_id', vendor.id)
        .order('created_at', { ascending: false });

      if (itemsErr) throw itemsErr;
      if (!vendorItems || vendorItems.length === 0) {
        return [];
      }

      // Group vendor items by order_id
      const itemsByOrderId = new Map<string, any[]>();
      vendorItems.forEach((item: any) => {
        if (!itemsByOrderId.has(item.order_id)) {
          itemsByOrderId.set(item.order_id, []);
        }
        itemsByOrderId.get(item.order_id)!.push(item);
      });

      const orderIds = Array.from(itemsByOrderId.keys());

      // 2. Fetch parent orders containing this vendor's items (with safe user projection)
      const { data: dbOrders, error: ordersErr } = await supabaseAdmin
        .from('orders')
        .select(`
          id,
          order_number,
          user_id,
          shipping_address,
          subtotal,
          total_amount,
          order_status,
          payment_status,
          created_at,
          users (
            id,
            first_name,
            last_name,
            email,
            phone
          )
        `)
        .in('id', orderIds)
        .order('created_at', { ascending: false });

      if (ordersErr) throw ordersErr;

      // 3. Parallel Batch Fetch for Payments (eliminates PGRST200 foreign key issue)
      const { data: dbPayments, error: paymentsError } = await supabaseAdmin
        .from('payments')
        .select('order_id, payment_method, amount, status, transaction_id, gateway_response')
        .in('order_id', orderIds);

      if (paymentsError) {
        console.warn('[Vendor API /api/orders GET] Payments fetch warning:', paymentsError.message);
      }

      const paymentsMap = new Map<string, any>();
      (dbPayments || []).forEach((p: any) => {
        if (p.order_id && !paymentsMap.has(p.order_id)) {
          paymentsMap.set(p.order_id, p);
        }
      });

      // 4. Map to vendor-isolated view
      return (dbOrders || []).map((o: any) => {
        const payment = paymentsMap.get(o.id);
        const user = o.users as any;
        const vendorOrderItems = itemsByOrderId.get(o.id) || [];

        let payMethodStr = 'Cash on Delivery (COD)';
        if (payment?.payment_method === PaymentMethod.EASYPAISA) payMethodStr = 'EasyPaisa';
        if (payment?.payment_method === PaymentMethod.JAZZCASH) payMethodStr = 'JazzCash';

        let statusStr = 'PENDING';
        if (o.order_status === OrderStatus.PROCESSING) statusStr = 'PROCESSING';
        if (o.order_status === OrderStatus.SHIPPED) statusStr = 'SHIPPED';
        if (o.order_status === OrderStatus.DELIVERED) statusStr = 'DELIVERED';
        if (o.order_status === OrderStatus.CANCELLED) statusStr = 'CANCELLED';

        const vendorSubtotal = vendorOrderItems.reduce((acc, item) => acc + Number(item.subtotal || 0), 0);
        const vendorItemsCount = vendorOrderItems.reduce((acc, item) => acc + Number(item.quantity || 0), 0);

        return {
          id: o.order_number,
          orderId: o.id,
          customerName: user ? `${user.first_name} ${user.last_name}`.trim() : 'Customer',
          customerPhone: (o.shipping_address as any)?.phone || user?.phone || '',
          shippingAddress: (o.shipping_address as any)?.address || '',
          date: new Date(o.created_at).toISOString().split('T')[0],
          total: vendorSubtotal,
          paymentMethod: payMethodStr,
          status: statusStr,
          itemsCount: vendorItemsCount,
          walletPhone: (payment?.gateway_response as any)?.phone || undefined,
          walletTid: payment?.transaction_id || undefined,
          items: vendorOrderItems.map((item: any) => ({
            id: item.variant_sku || item.variant_id,
            name: item.product_name,
            image: '',
            qty: item.quantity,
            price: Number(item.unit_price)
          }))
        };
      });
    })();

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('DATABASE_TIMEOUT')), QUERY_TIMEOUT_MS)
    );

    const result = await Promise.race([queryPromise, timeoutPromise]);
    return NextResponse.json(result);
  } catch (err: any) {
    console.error('[Vendor API /api/orders GET] Internal error:', err?.message || err);
    if (err?.message === 'DATABASE_TIMEOUT') {
      return NextResponse.json(
        { success: false, error: 'Order request timed out. Please try again.' },
        { status: 504 }
      );
    }
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  const auth = await authenticateVendor(request);
  if ('errorResponse' in auth) {
    return auth.errorResponse;
  }
  const vendor = auth.vendor;

  try {
    const body = await request.json();

    if (!body?.id || typeof body.id !== 'string') {
      return NextResponse.json({ success: false, error: 'Missing order identifier' }, { status: 400 });
    }

    // Fetch order with all items
    const { data: order, error: orderError } = await supabaseAdmin
      .from('orders')
      .select('*, order_items(*)')
      .or(`order_number.eq.${body.id},id.eq.${body.id}`)
      .maybeSingle();

    if (orderError) throw orderError;
    if (!order) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    // Verify vendor ownership: at least one order_item must belong to this vendor
    const allItems = order.order_items || [];
    const vendorItems = allItems.filter((item: any) => item.vendor_id === vendor.id);

    if (vendorItems.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: You do not have permission to manage this order' },
        { status: 403 }
      );
    }

    // Validate requested status
    const requestedStatus = String(body.status || '').toUpperCase().trim();
    let nextStatus: OrderStatus;
    if (requestedStatus === 'PENDING') nextStatus = OrderStatus.PENDING;
    else if (requestedStatus === 'PROCESSING') nextStatus = OrderStatus.PROCESSING;
    else if (requestedStatus === 'SHIPPED') nextStatus = OrderStatus.SHIPPED;
    else if (requestedStatus === 'DELIVERED') nextStatus = OrderStatus.DELIVERED;
    else if (requestedStatus === 'CANCELLED' || requestedStatus === 'REFUNDED') nextStatus = OrderStatus.CANCELLED;
    else {
      return NextResponse.json({ success: false, error: 'Invalid order status transition requested' }, { status: 400 });
    }

    return await withOrderProcessingLock(order.id, async () => {
      // Re-fetch current order state inside lock to prevent stale data
      const { data: freshOrder, error: freshOrderErr } = await supabaseAdmin
        .from('orders')
        .select('*, order_items(*)')
        .eq('id', order.id)
        .maybeSingle();

      if (freshOrderErr || !freshOrder) {
        return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
      }

      const currentAllItems = freshOrder.order_items || [];
      const currentVendorItems = currentAllItems.filter((item: any) => item.vendor_id === vendor.id);
      const oldStatus = freshOrder.order_status;

      // Disallow invalid backwards transitions for finalized orders
      if (oldStatus === OrderStatus.CANCELLED && nextStatus !== OrderStatus.CANCELLED) {
        return NextResponse.json({ success: false, error: 'Cancelled orders cannot be reopened' }, { status: 400 });
      }
      if (oldStatus === OrderStatus.DELIVERED && nextStatus !== OrderStatus.DELIVERED && nextStatus !== OrderStatus.CANCELLED) {
        return NextResponse.json({ success: false, error: 'Delivered orders cannot transition back to pending or processing' }, { status: 400 });
      }

      // Block vendors from self-confirming PENDING JazzCash/EasyPaisa wallet payments
      const { data: orderPayment } = await supabaseAdmin
        .from('payments')
        .select('id, payment_method, status')
        .eq('order_id', order.id)
        .maybeSingle();

      const isPlatformWallet =
        orderPayment?.payment_method === PaymentMethod.JAZZCASH ||
        orderPayment?.payment_method === PaymentMethod.EASYPAISA;

      if (
        oldStatus === OrderStatus.PENDING &&
        isPlatformWallet &&
        nextStatus !== OrderStatus.PENDING &&
        nextStatus !== OrderStatus.CANCELLED
      ) {
        return NextResponse.json(
          { success: false, error: 'Forbidden: JazzCash/EasyPaisa payments must be verified by Super Admin first.' },
          { status: 403 }
        );
      }

      // Update ONLY this vendor's order items that have not yet transitioned to nextStatus
      const { data: transitionedItems, error: updateItemsError } = await supabaseAdmin
        .from('order_items')
        .update({ status: nextStatus, updated_at: new Date().toISOString() })
        .eq('order_id', order.id)
        .eq('vendor_id', vendor.id)
        .neq('status', nextStatus)
        .select('id, status');

      if (updateItemsError) throw updateItemsError;

      const didTransitionItems = (transitionedItems || []).length > 0;

      // Check if parent order status should be updated
      const otherVendorItems = currentAllItems.filter((item: any) => item.vendor_id !== vendor.id);
      const shouldUpdateParent = otherVendorItems.length === 0 || otherVendorItems.every((it: any) => it.status === nextStatus);

      if (shouldUpdateParent) {
        const { error: updateOrderError } = await supabaseAdmin
          .from('orders')
          .update({ order_status: nextStatus })
          .eq('id', order.id);

        if (updateOrderError) throw updateOrderError;
      }

      // Handle Idempotent Wallet Transitions Scoped to THIS Vendor's Items
      if (didTransitionItems && nextStatus !== oldStatus) {
        const vendorSubtotal = currentVendorItems.reduce((acc: number, item: any) => acc + Number(item.subtotal || 0), 0);
        const commissionRate = Number(vendor.commission_rate || 10) / 100;
        const commission = Math.round(vendorSubtotal * commissionRate);
        const netAmount = vendorSubtotal - commission;
        const today = new Date().toISOString().split('T')[0];

        // Refresh vendor wallet record to prevent race conditions
        const { data: currentVendor } = await supabaseAdmin
          .from('vendors')
          .select('wallet')
          .eq('id', vendor.id)
          .maybeSingle();

        const wallet = (currentVendor?.wallet as any) || {
          availableBalance: 0,
          pendingBalance: 0,
          lifetimeSales: 0,
          lifetimeCommission: 0,
          transactions: []
        };

        const transactions: any[] = Array.isArray(wallet.transactions) ? wallet.transactions : [];

        if (nextStatus === OrderStatus.DELIVERED && oldStatus !== OrderStatus.DELIVERED) {
          // Idempotency check: verify this order hasn't already been credited
          const alreadyCredited = transactions.some((t: any) => t.orderId === freshOrder.order_number && t.type === 'SALE');
          if (!alreadyCredited) {
            wallet.pendingBalance = Math.max(0, (wallet.pendingBalance || 0) - vendorSubtotal);
            wallet.availableBalance = (wallet.availableBalance || 0) + netAmount;
            wallet.lifetimeSales = (wallet.lifetimeSales || 0) + vendorSubtotal;
            wallet.lifetimeCommission = (wallet.lifetimeCommission || 0) + commission;

            transactions.push({
              id: `txn-sale-${freshOrder.order_number}-${Date.now()}`,
              type: 'SALE',
              amount: vendorSubtotal,
              orderId: freshOrder.order_number,
              date: today,
              status: 'COMPLETED',
              details: `Gross Sale for Order #${freshOrder.order_number}`
            });

            transactions.push({
              id: `txn-comm-${freshOrder.order_number}-${Date.now()}`,
              type: 'COMMISSION',
              amount: commission,
              orderId: freshOrder.order_number,
              date: today,
              status: 'COMPLETED',
              details: `${Math.round(commissionRate * 100)}% Buy Babu Commission for Order #${freshOrder.order_number}`
            });

            wallet.transactions = transactions;

            await supabaseAdmin
              .from('vendors')
              .update({ wallet })
              .eq('id', vendor.id);
          }
        }

        if (nextStatus === OrderStatus.CANCELLED && oldStatus !== OrderStatus.CANCELLED) {
          if (orderPayment) {
            const nextPayStatus =
              orderPayment.status === PaymentStatus.COMPLETED
                ? PaymentStatus.REFUNDED
                : PaymentStatus.FAILED;
            await supabaseAdmin
              .from('payments')
              .update({ status: nextPayStatus })
              .eq('id', orderPayment.id);
          }

          const alreadyRefunded = transactions.some((t: any) => t.orderId === freshOrder.order_number && t.type === 'REFUND');
          if (!alreadyRefunded) {
            if (oldStatus === OrderStatus.DELIVERED) {
              wallet.availableBalance = Math.max(0, (wallet.availableBalance || 0) - netAmount);
              wallet.lifetimeSales = Math.max(0, (wallet.lifetimeSales || 0) - vendorSubtotal);
              wallet.lifetimeCommission = Math.max(0, (wallet.lifetimeCommission || 0) - commission);
            } else {
              wallet.pendingBalance = Math.max(0, (wallet.pendingBalance || 0) - vendorSubtotal);
            }

            transactions.push({
              id: `txn-ref-${freshOrder.order_number}-${Date.now()}`,
              type: 'REFUND',
              amount: vendorSubtotal,
              orderId: freshOrder.order_number,
              date: today,
              status: 'COMPLETED',
              details: `Cancellation/Refund for Order #${freshOrder.order_number} (${oldStatus === OrderStatus.DELIVERED ? `reversing net credit PKR ${netAmount.toLocaleString()}` : 'releasing pending allocation'})`
            });

            wallet.transactions = transactions;

            await supabaseAdmin
              .from('vendors')
              .update({ wallet })
              .eq('id', vendor.id);

            // Restore inventory for this vendor's items
            for (const item of currentVendorItems) {
              if (item.variant_id) {
                try {
                  const { data: inv } = await supabaseAdmin
                    .from('inventories')
                    .select('id, quantity')
                    .eq('variant_id', item.variant_id)
                    .maybeSingle();

                  if (inv) {
                    await supabaseAdmin
                      .from('inventories')
                      .update({ quantity: (inv.quantity || 0) + item.quantity })
                      .eq('id', inv.id);
                  }
                } catch (invErr) {
                  console.warn('Vendor stock restoration warning:', invErr);
                }
              }
            }
          }
        }
      }

      return NextResponse.json({ success: true, status: nextStatus });
    });
  } catch (err: any) {
    console.error('[Vendor API /api/orders PUT] Error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 400 });
  }
}
