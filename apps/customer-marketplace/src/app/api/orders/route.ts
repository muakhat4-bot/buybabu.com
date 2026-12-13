import { NextResponse } from 'next/server';
import { supabaseAdmin, OrderStatus, PaymentMethod, PaymentStatus } from '@villex/supabase';
import { randomUUID } from 'crypto';

export const dynamic = 'force-dynamic';

const QUERY_TIMEOUT_MS = 10000;
const AUTH_TIMEOUT_MS = 5000;

function sanitizeFilterValue(value: string): string {
  // Strip characters that can alter PostgREST filter expressions
  return value.replace(/[^a-zA-Z0-9._@-]/g, '').slice(0, 128);
}

export async function GET(request: Request) {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const controller = new AbortController();

  try {
    // 1. Authoritative Customer Identification (with explicit timeout guard)
    let customerUserId: string | null = null;
    const authHeader = request.headers.get('authorization');

    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.replace(/^Bearer\s+/i, '').trim();
      if (token) {
        let authTimeoutId: ReturnType<typeof setTimeout> | undefined;
        try {
          const authPromise = supabaseAdmin.auth.getUser(token);
          const authTimeoutPromise = new Promise<never>((_, reject) => {
            authTimeoutId = setTimeout(() => reject(new Error('AUTH_TIMEOUT')), AUTH_TIMEOUT_MS);
          });
          const { data: userData } = await Promise.race([authPromise, authTimeoutPromise]);
          if (userData?.user?.id) {
            customerUserId = userData.user.id;
          }
        } catch (authErr: any) {
          if (authErr?.message === 'AUTH_TIMEOUT') {
            return NextResponse.json(
              { error: 'Authentication verification timed out. Please try again.' },
              { status: 504 }
            );
          }
          console.warn('[API /api/orders GET] Auth token validation error:', authErr);
        } finally {
          if (authTimeoutId) clearTimeout(authTimeoutId);
        }
      }
    }

    const { searchParams } = new URL(request.url);
    const rawOrderNumber = (searchParams.get('orderNumber') || searchParams.get('id') || '').trim();
    const orderNumber = rawOrderNumber ? sanitizeFilterValue(rawOrderNumber) : '';
    const guestEmail = (searchParams.get('email') || '').toLowerCase().trim().slice(0, 254);
    const guestPhone = (searchParams.get('phone') || '').trim().slice(0, 32);

    const parsedPage = Number.parseInt(searchParams.get('page') || '1', 10);
    const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

    const parsedLimit = Number.parseInt(searchParams.get('limit') || '20', 10);
    const limit = Number.isFinite(parsedLimit) ? Math.min(50, Math.max(1, parsedLimit)) : 20;
    const skip = (page - 1) * limit;

    // Security Gate: Block unbounded full-table scans.
    // Customer must either be authenticated OR provide verified guest order lookup params.
    if (!customerUserId) {
      if (orderNumber && (guestEmail || guestPhone)) {
        // Allow guest lookup of their specific order with verification
      } else if (orderNumber && !guestEmail && !guestPhone) {
        return NextResponse.json(
          { error: 'Missing email or phone for guest order lookup.' },
          { status: 400 }
        );
      } else {
        return NextResponse.json(
          { error: 'Unauthorized. Please log in or provide an orderNumber with email/phone.' },
          { status: 401 }
        );
      }
    }

    // 2. Query Orders with AbortController + Timeout Protection
    const queryPromise = (async () => {
      let query = supabaseAdmin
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
          order_items (
            id,
            variant_id,
            product_name,
            variant_sku,
            unit_price,
            quantity,
            subtotal,
            status
          ),
          users (
            id,
            first_name,
            last_name,
            email,
            phone
          )
        `)
        .order('created_at', { ascending: false })
        .range(skip, skip + limit - 1)
        .abortSignal(controller.signal);

      if (customerUserId) {
        query = query.eq('user_id', customerUserId);
      } else if (orderNumber) {
        query = query.eq('order_number', orderNumber);
      }

      const { data: dbOrders, error: ordersError } = await query;
      if (ordersError) throw ordersError;

      // Guest order verification check
      let filteredOrders = dbOrders || [];
      if (!customerUserId && orderNumber) {
        filteredOrders = filteredOrders.filter(o => {
          const user = o.users as any;
          const shipping = (o.shipping_address as any) || {};
          const emailMatch = guestEmail && (user?.email?.toLowerCase() === guestEmail || shipping?.email?.toLowerCase() === guestEmail);
          const phoneMatch = guestPhone && (user?.phone === guestPhone || shipping?.phone === guestPhone);
          return emailMatch || phoneMatch;
        });
      }

      if (filteredOrders.length === 0) {
        return [];
      }

      // 3. Parallel Batch Fetch for Payments (eliminates PGRST200 foreign key issue)
      const orderIds = filteredOrders.map(o => o.id);
      const { data: dbPayments, error: paymentsError } = await supabaseAdmin
        .from('payments')
        .select('order_id, payment_method, amount, status, transaction_id, gateway_response')
        .in('order_id', orderIds)
        .abortSignal(controller.signal);

      if (paymentsError) {
        console.warn('[API /api/orders GET] Payments fetch warning:', paymentsError.message);
      }

      const paymentsMap = new Map<string, any>();
      (dbPayments || []).forEach((p: any) => {
        if (p.order_id && !paymentsMap.has(p.order_id)) {
          paymentsMap.set(p.order_id, p);
        }
      });

      // 4. Map to Standard Response Contract
      return filteredOrders.map((o: any) => {
        const payment = paymentsMap.get(o.id);
        const user = o.users;

        let payMethodStr = 'Cash on Delivery (COD)';
        if (payment?.payment_method === PaymentMethod.EASYPAISA) payMethodStr = 'EasyPaisa';
        if (payment?.payment_method === PaymentMethod.JAZZCASH) payMethodStr = 'JazzCash';
        if (payment?.payment_method === 'STRIPE') payMethodStr = 'Stripe';

        let statusStr = 'PENDING';
        if (o.order_status === OrderStatus.PROCESSING) statusStr = 'PROCESSING';
        if (o.order_status === OrderStatus.SHIPPED) statusStr = 'SHIPPED';
        if (o.order_status === OrderStatus.DELIVERED) statusStr = 'DELIVERED';
        if (o.order_status === OrderStatus.CANCELLED) statusStr = 'CANCELLED';

        const items = o.order_items || [];

        return {
          id: o.order_number,
          orderId: o.id,
          customerName: user ? `${user.first_name} ${user.last_name}`.trim() : 'Customer',
          customerEmail: user?.email || '',
          customerPhone: (o.shipping_address as any)?.phone || user?.phone || '',
          shippingAddress: (o.shipping_address as any)?.address || '',
          date: new Date(o.created_at).toISOString().split('T')[0],
          subtotal: Number(o.subtotal || o.total_amount),
          total: Number(o.total_amount),
          paymentMethod: payMethodStr,
          status: statusStr,
          itemsCount: items.reduce((acc: number, item: any) => acc + item.quantity, 0),
          walletPhone: (payment?.gateway_response as any)?.phone || undefined,
          walletTid: payment?.transaction_id || undefined,
          items: items.map((item: any) => ({
            id: item.variant_sku || item.variant_id,
            name: item.product_name,
            image: '',
            qty: item.quantity,
            price: Number(item.unit_price)
          }))
        };
      });
    })();

    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => {
        controller.abort();
        reject(new Error('DATABASE_TIMEOUT'));
      }, QUERY_TIMEOUT_MS);
    });

    const result = await Promise.race([queryPromise, timeoutPromise]);
    return NextResponse.json(result);
  } catch (err: any) {
    console.error('[API /api/orders GET] Internal error:', err?.message || err);
    if (err?.message === 'DATABASE_TIMEOUT' || err?.name === 'AbortError') {
      return NextResponse.json(
        { error: 'Order request timed out. Please try again.' },
        { status: 504 }
      );
    }
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    if (!body.items || !Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json({ success: false, error: 'Checkout cart is empty.' }, { status: 400 });
    }

    // 1. Authoritative Customer Identification
    let customerUserId: string | null = null;
    const authHeader = request.headers.get('authorization');

    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.replace(/^Bearer\s+/i, '').trim();
      const { data: userData } = await supabaseAdmin.auth.getUser(token);
      if (userData?.user?.id) {
        customerUserId = userData.user.id;
      }
    }

    const customerEmail = (body.customerEmail || body.email || 'customer@villex.pk').toLowerCase().trim();
    const customerPhone = body.customerPhone || body.phone || '0321-9876543';
    const customerName = (body.customerName || body.name || 'Customer').trim();
    const [firstName, ...restName] = customerName.split(' ');
    const lastName = restName.join(' ') || '';

    // If unauthenticated guest, resolve or provision user record to satisfy NOT NULL FK constraint
    if (!customerUserId) {
      const { data: existingUser } = await supabaseAdmin
        .from('users')
        .select('id')
        .eq('email', customerEmail)
        .maybeSingle();

      if (existingUser?.id) {
        customerUserId = existingUser.id;
      } else {
        const newUserId = randomUUID();
        const { data: newUser, error: userCreateErr } = await supabaseAdmin
          .from('users')
          .insert({
            id: newUserId,
            email: customerEmail,
            password_hash: '$2b$10$devSaltPlaceholderForHashedPasswords1234567890',
            first_name: firstName || 'Walk-in',
            last_name: lastName || 'Customer',
            phone: customerPhone,
            is_active: true
          })
          .select('id')
          .single();

        if (userCreateErr || !newUser) {
          // Fallback to default walk-in customer if creation collision
          const { data: fallbackUser } = await supabaseAdmin
            .from('users')
            .select('id')
            .eq('email', 'customer@villex.pk')
            .maybeSingle();
          customerUserId = fallbackUser?.id || newUserId;
        } else {
          customerUserId = newUser.id;
          // Assign customer role if role exists
          try {
            const { data: role } = await supabaseAdmin.from('roles').select('id').eq('name', 'CUSTOMER').maybeSingle();
            if (role) {
              await supabaseAdmin.from('user_roles').insert({ user_id: customerUserId, role_id: role.id });
            }
          } catch {
            // Role assignment optional
          }
        }
      }
    }

    // 2. Persistent Idempotency Check
    const orderNumber = body.id || body.orderNumber || `BB-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const { data: existingOrder } = await supabaseAdmin
      .from('orders')
      .select('id, order_number, total_amount, order_status')
      .eq('order_number', orderNumber)
      .maybeSingle();

    if (existingOrder) {
      return NextResponse.json({
        success: true,
        order: {
          id: existingOrder.order_number,
          orderId: existingOrder.id,
          total: Number(existingOrder.total_amount),
          status: existingOrder.order_status
        }
      });
    }

    // 3. Server-Authoritative Pricing, Variant Resolution & Flash Deal Check
    const nowIso = new Date().toISOString();
    let calculatedSubtotal = 0;
    const validatedItems: Array<{
      variant: any;
      product: any;
      vendor: any;
      quantity: number;
      unitPrice: number;
      lineSubtotal: number;
      commission: number;
      dealId: string | null;
    }> = [];

    // Deduplicate and aggregate quantities by item ID
    const aggregatedCartItems: Record<string, { id: string; name?: string; qty: number }> = {};
    for (const rawItem of body.items) {
      const lineId = String(rawItem.id || rawItem.variant_id || rawItem.sku || '').trim();
      const quantity = Math.max(1, parseInt(rawItem.qty || rawItem.quantity || '1', 10));
      if (!lineId) continue;
      if (!aggregatedCartItems[lineId]) {
        aggregatedCartItems[lineId] = { id: lineId, name: rawItem.name, qty: quantity };
      } else {
        aggregatedCartItems[lineId].qty += quantity;
      }
    }

    for (const lineKey of Object.keys(aggregatedCartItems)) {
      const item = aggregatedCartItems[lineKey];
      if (!item) continue;

      // Query variant by sanitized SKU, ID, or product_id
      const safeItemId = sanitizeFilterValue(item.id);
      let { data: variants } = safeItemId
        ? await supabaseAdmin
            .from('product_variants')
            .select(`
              id,
              sku,
              price,
              product_id,
              products!inner (
                id,
                name,
                status,
                approval_status,
                vendor_id,
                vendors!inner (
                  id,
                  store_name,
                  commission_rate,
                  status
                )
              )
            `)
            .or(`id.eq.${safeItemId},sku.eq.${safeItemId},product_id.eq.${safeItemId}`)
            .limit(1)
        : { data: [] as any[] };

      let variant = variants?.[0];

      if (!variant) {
        // Fallback to name match or any active variant
        const { data: variantsByName } = await supabaseAdmin
          .from('product_variants')
          .select(`
            id,
            sku,
            price,
            product_id,
            products!inner (
              id,
              name,
              status,
              approval_status,
              vendor_id,
              vendors!inner (
                id,
                store_name,
                commission_rate,
                status
              )
            )
          `)
          .eq('products.name', item.name || '')
          .limit(1);

        variant = variantsByName?.[0];
      }

      if (!variant) {
        return NextResponse.json({ success: false, error: `Product variant "${item.name || item.id}" could not be verified.` }, { status: 400 });
      }

      const rawProduct = (variant as any).products;
      const product = Array.isArray(rawProduct) ? rawProduct[0] : rawProduct;
      const rawVendor = product?.vendors;
      const vendor = Array.isArray(rawVendor) ? rawVendor[0] : rawVendor;

      // Check for active approved Flash Deal on this product/variant
      let activeDeal: any = null;
      try {
        const { data: deal } = await supabaseAdmin
          .from('flash_deals')
          .select('*')
          .or(`variant_id.eq.${variant.id},product_id.eq.${product.id}`)
          .eq('status', 'APPROVED')
          .eq('is_active', true)
          .lte('starts_at', nowIso)
          .gte('ends_at', nowIso)
          .maybeSingle();

        if (deal) {
          const promoStock = Number(deal.promotional_stock || 0);
          const soldCount = Number(deal.sold_count || 0);
          const reservedStock = Number(deal.reserved_stock || 0);
          const availableDealStock = Math.max(0, promoStock - soldCount - reservedStock);

          if (availableDealStock >= item.qty) {
            activeDeal = deal;
          }
        }
      } catch {
        // Flash deals table might not be initialized
      }

      // Server-authoritative unit price
      const unitPrice = activeDeal ? Number(activeDeal.deal_price) : Number(variant.price || 0);
      const lineSubtotal = unitPrice * item.qty;
      calculatedSubtotal += lineSubtotal;

      // Server-authoritative vendor commission calculation
      const vendorCommissionRate = Number(vendor?.commission_rate || 10) / 100;
      const commission = Math.round(lineSubtotal * vendorCommissionRate);

      // Inventory check
      try {
        const { data: inventory } = await supabaseAdmin
          .from('inventories')
          .select('id, quantity')
          .eq('variant_id', variant.id)
          .maybeSingle();

        if (inventory && Number(inventory.quantity) < item.qty) {
          return NextResponse.json(
            { success: false, error: `Insufficient inventory for product "${product.name}". Available: ${inventory.quantity}, Requested: ${item.qty}` },
            { status: 400 }
          );
        }
      } catch {
        // Inventory table bypass if not linked
      }

      validatedItems.push({
        variant,
        product,
        vendor,
        quantity: item.qty,
        unitPrice,
        lineSubtotal,
        commission,
        dealId: activeDeal ? activeDeal.id : null
      });
    }

    const shippingFee = 250; // Authoritative server-controlled flat shipping fee (PKR 250)
    const finalTotalAmount = calculatedSubtotal + shippingFee;

    // 4. Order and Payment Status Mapping (always PENDING on creation)
    const orderStatus: OrderStatus = OrderStatus.PENDING;

    let payMethod: PaymentMethod = PaymentMethod.COD;
    if (body.paymentMethod === 'EasyPaisa' || body.paymentMethod === PaymentMethod.EASYPAISA) payMethod = PaymentMethod.EASYPAISA;
    if (body.paymentMethod === 'JazzCash' || body.paymentMethod === PaymentMethod.JAZZCASH) payMethod = PaymentMethod.JAZZCASH;

    const isWalletPayment = payMethod === PaymentMethod.JAZZCASH || payMethod === PaymentMethod.EASYPAISA;
    let validatedWalletPhone: string | null = null;
    let validatedWalletTid: string | null = null;

    if (isWalletPayment) {
      const cleanPhone = String(body.walletPhone || '').replace(/\s/g, '').trim();
      const cleanTid = String(body.walletTid || '').replace(/\s/g, '').trim();

      if (!/^03\d{9}$/.test(cleanPhone)) {
        return NextResponse.json(
          { success: false, error: 'Please provide a valid 11-digit Pakistani mobile number starting with 03.' },
          { status: 400 }
        );
      }

      if (!/^\d{12}$/.test(cleanTid)) {
        return NextResponse.json(
          { success: false, error: 'Please provide a valid 12-digit Transaction ID (TID).' },
          { status: 400 }
        );
      }

      const { data: existingTid, error: tidCheckErr } = await supabaseAdmin
        .from('payments')
        .select('id')
        .eq('transaction_id', cleanTid)
        .maybeSingle();

      if (tidCheckErr) throw tidCheckErr;
      if (existingTid) {
        return NextResponse.json(
          { success: false, error: 'This Transaction ID has already been used.' },
          { status: 409 }
        );
      }

      validatedWalletPhone = cleanPhone;
      validatedWalletTid = cleanTid;
    }

    // 5. Create Parent Order
    const orderId = randomUUID();
    const shippingAddressObj = {
      name: customerName,
      address: body.shippingAddress || 'N/A',
      phone: customerPhone,
      city: body.city || 'Karachi'
    };

    const { data: order, error: orderError } = await supabaseAdmin
      .from('orders')
      .insert({
        id: orderId,
        user_id: customerUserId,
        order_number: orderNumber,
        subtotal: calculatedSubtotal,
        total_amount: finalTotalAmount,
        shipping_address: shippingAddressObj,
        billing_address: shippingAddressObj,
        order_status: orderStatus,
        created_at: new Date(body.date || Date.now()).toISOString()
      })
      .select()
      .single();

    if (orderError) throw orderError;

    // 6. Create Payment Record (always PENDING; rollback order on failure)
    const paymentStatus = PaymentStatus.PENDING;

    const { error: paymentError } = await supabaseAdmin
      .from('payments')
      .insert({
        id: randomUUID(),
        order_id: order.id,
        payment_method: payMethod,
        amount: finalTotalAmount,
        status: paymentStatus,
        transaction_id: isWalletPayment ? validatedWalletTid : null,
        gateway_response: isWalletPayment
          ? { phone: validatedWalletPhone, tid: validatedWalletTid }
          : {}
      });

    if (paymentError) {
      await supabaseAdmin.from('orders').delete().eq('id', order.id);
      if (paymentError.code === '23505') {
        return NextResponse.json(
          { success: false, error: 'This Transaction ID has already been used.' },
          { status: 409 }
        );
      }
      console.error('Payment insert error:', paymentError.message);
      return NextResponse.json(
        { success: false, error: 'Failed to record payment. Please try again.' },
        { status: 500 }
      );
    }

    // 7. Insert Order Items & Decrement Stock / Promotional Allocations
    for (const vItem of validatedItems) {
      const { error: itemInsertErr } = await supabaseAdmin
        .from('order_items')
        .insert({
          id: randomUUID(),
          order_id: order.id,
          variant_id: vItem.variant.id,
          vendor_id: vItem.product.vendor_id,
          product_name: vItem.product.name,
          variant_sku: vItem.variant.sku,
          unit_price: vItem.unitPrice,
          quantity: vItem.quantity,
          subtotal: vItem.lineSubtotal,
          commission_fee: vItem.commission,
          status: orderStatus
        });

      if (itemInsertErr) {
        console.error('Order item insert error:', itemInsertErr);
        await supabaseAdmin.from('order_items').delete().eq('order_id', order.id);
        await supabaseAdmin.from('payments').delete().eq('order_id', order.id);
        await supabaseAdmin.from('orders').delete().eq('id', order.id);
        return NextResponse.json(
          { success: false, error: 'Failed to create order items. Please try again.' },
          { status: 500 }
        );
      }

      // Decrement inventory quantity
      try {
        const { data: currentInv } = await supabaseAdmin
          .from('inventories')
          .select('id, quantity')
          .eq('variant_id', vItem.variant.id)
          .maybeSingle();

        if (currentInv) {
          const newQty = Math.max(0, Number(currentInv.quantity) - vItem.quantity);
          await supabaseAdmin
            .from('inventories')
            .update({ quantity: newQty })
            .eq('id', currentInv.id);
        }
      } catch (invErr) {
        console.warn('Inventory decrement warning:', invErr);
      }

      // If item was purchased under an active flash deal, record sold count
      if (vItem.dealId) {
        try {
          const { data: currentDeal } = await supabaseAdmin
            .from('flash_deals')
            .select('sold_count')
            .eq('id', vItem.dealId)
            .maybeSingle();

          if (currentDeal) {
            await supabaseAdmin
              .from('flash_deals')
              .update({ sold_count: (currentDeal.sold_count || 0) + vItem.quantity })
              .eq('id', vItem.dealId);
          }
        } catch (dealErr) {
          console.warn('Flash deal sold count update warning:', dealErr);
        }
      }
    }

    // 8. Update Vendor Wallets with net pending amount
    for (const vItem of validatedItems) {
      if (vItem.vendor) {
        try {
          const { data: currentVendor } = await supabaseAdmin
            .from('vendors')
            .select('wallet')
            .eq('id', vItem.vendor.id)
            .maybeSingle();

          const wallet = (currentVendor?.wallet as any) || {
            availableBalance: 0,
            pendingBalance: 0,
            lifetimeSales: 0,
            lifetimeCommission: 0
          };
          const netVendorAmount = vItem.lineSubtotal - vItem.commission;
          wallet.pendingBalance = (wallet.pendingBalance || 0) + netVendorAmount;
          wallet.lifetimeSales = (wallet.lifetimeSales || 0) + vItem.lineSubtotal;
          wallet.lifetimeCommission = (wallet.lifetimeCommission || 0) + vItem.commission;

          await supabaseAdmin
            .from('vendors')
            .update({ wallet })
            .eq('id', vItem.vendor.id);
        } catch (wErr) {
          console.warn('Vendor wallet update warning:', wErr);
        }
      }
    }

    return NextResponse.json({
      success: true,
      order: {
        id: orderNumber,
        orderId: order.id,
        subtotal: calculatedSubtotal,
        shippingFee,
        total: finalTotalAmount,
        status: orderStatus,
        customerName,
        customerPhone,
        shippingAddress: body.shippingAddress
      }
    }, { status: 201 });
  } catch (err: any) {
    console.error('Order creation error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 400 });
  }
}

export async function PUT(request: Request) {
  try {
    let customerUserId: string | null = null;
    const authHeader = request.headers.get('authorization');

    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.replace(/^Bearer\s+/i, '').trim();
      try {
        const { data: userData } = await supabaseAdmin.auth.getUser(token);
        if (userData?.user?.id) {
          customerUserId = userData.user.id;
        }
      } catch (authErr) {
        console.warn('[Customer API /api/orders PUT] Auth token validation error:', authErr);
      }
    }

    const body = await request.json();

    if (!body?.id || typeof body.id !== 'string') {
      return NextResponse.json({ success: false, error: 'Missing order identifier' }, { status: 400 });
    }

    const { data: order, error: orderError } = await supabaseAdmin
      .from('orders')
      .select('*, order_items(*), users(id, email, phone)')
      .or(`order_number.eq.${body.id},id.eq.${body.id}`)
      .maybeSingle();

    if (orderError) throw orderError;
    if (!order) {
      return NextResponse.json({ success: false, error: 'Order not found' }, { status: 404 });
    }

    // Customer ownership verification
    if (customerUserId) {
      if (order.user_id !== customerUserId) {
        return NextResponse.json({ success: false, error: 'Forbidden: You do not own this order' }, { status: 403 });
      }
    } else {
      // Guest verification
      const guestEmail = body.email?.toLowerCase().trim();
      const guestPhone = body.phone?.trim();
      const user = order.users as any;
      const shipping = (order.shipping_address as any) || {};
      const emailMatch = guestEmail && (user?.email?.toLowerCase() === guestEmail || shipping?.email?.toLowerCase() === guestEmail);
      const phoneMatch = guestPhone && (user?.phone === guestPhone || shipping?.phone === guestPhone);

      if (!emailMatch && !phoneMatch) {
        return NextResponse.json(
          { success: false, error: 'Unauthorized: Authentication required to update order' },
          { status: 401 }
        );
      }
    }

    const requestedStatus = String(body.status || '').toUpperCase().trim();

    // Customer status transition rules: customers can only cancel pending orders or request return on delivered orders
    if (requestedStatus === 'CANCELLED' || requestedStatus === 'CANCEL') {
      if (order.order_status !== OrderStatus.PENDING && order.order_status !== OrderStatus.PROCESSING) {
        return NextResponse.json(
          { success: false, error: 'Cannot cancel an order that is already shipped or delivered' },
          { status: 400 }
        );
      }

      // Idempotent cancellation and stock restoration
      const items = order.order_items || [];
      for (const item of items) {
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
            console.warn('Stock restoration warning:', invErr);
          }
        }
      }

      const { error: updateOrderError } = await supabaseAdmin
        .from('orders')
        .update({ order_status: OrderStatus.CANCELLED })
        .eq('id', order.id);

      if (updateOrderError) throw updateOrderError;

      const { error: updateItemsError } = await supabaseAdmin
        .from('order_items')
        .update({ status: OrderStatus.CANCELLED })
        .eq('order_id', order.id);

      if (updateItemsError) throw updateItemsError;

      // Sync payments.status on cancellation (COMPLETED -> REFUNDED, PENDING -> FAILED)
      const { data: existingPayment } = await supabaseAdmin
        .from('payments')
        .select('id, status')
        .eq('order_id', order.id)
        .maybeSingle();

      if (existingPayment) {
        const nextPayStatus =
          existingPayment.status === PaymentStatus.COMPLETED
            ? PaymentStatus.REFUNDED
            : PaymentStatus.FAILED;
        await supabaseAdmin
          .from('payments')
          .update({ status: nextPayStatus })
          .eq('id', existingPayment.id);
      }

      // Reverse vendor wallets for cancelled items
      const vendorReversals = new Map<string, { gross: number; commission: number; net: number }>();
      for (const item of items) {
        if (!item.vendor_id) continue;
        const gross = Number(item.subtotal || 0);
        const comm = Number(item.commission_fee || 0);
        const net = gross - comm;
        const prev = vendorReversals.get(item.vendor_id) || { gross: 0, commission: 0, net: 0 };
        vendorReversals.set(item.vendor_id, {
          gross: prev.gross + gross,
          commission: prev.commission + comm,
          net: prev.net + net,
        });
      }

      for (const [vendorId, rev] of vendorReversals.entries()) {
        try {
          const { data: currentVendor } = await supabaseAdmin
            .from('vendors')
            .select('wallet')
            .eq('id', vendorId)
            .maybeSingle();

          if (currentVendor?.wallet) {
            const wallet = currentVendor.wallet as any;
            wallet.pendingBalance = Math.max(0, Number(wallet.pendingBalance || 0) - rev.net);
            wallet.lifetimeSales = Math.max(0, Number(wallet.lifetimeSales || 0) - rev.gross);
            wallet.lifetimeCommission = Math.max(0, Number(wallet.lifetimeCommission || 0) - rev.commission);
            await supabaseAdmin
              .from('vendors')
              .update({ wallet })
              .eq('id', vendorId);
          }
        } catch (walletErr) {
          console.warn('Vendor wallet cancellation reversal warning:', walletErr);
        }
      }

      return NextResponse.json({ success: true, status: 'CANCELLED' });
    }

    if (requestedStatus === 'RETURN_REQUESTED') {
      if (order.order_status !== OrderStatus.DELIVERED) {
        return NextResponse.json(
          { success: false, error: 'Returns can only be requested for delivered orders' },
          { status: 400 }
        );
      }

      // Customer return request acknowledged
      return NextResponse.json({ success: true, status: 'RETURN_REQUESTED' });
    }

    return NextResponse.json(
      { success: false, error: 'Unauthorized action: Customers cannot change operational order status' },
      { status: 403 }
    );
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 400 });
  }
}
