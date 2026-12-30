import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@villex/supabase';

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get('Authorization') || '';
    const token = authHeader.replace('Bearer ', '').trim();
    if (!token) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Missing token' }, { status: 401 });
    }

    // 1. Verify access token with Supabase Auth
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Invalid token' }, { status: 401 });
    }

    const body = await request.json();
    const { id, email, firstName, lastName, phone } = body;

    // Security guard: Ensure user is only updating their own data
    if (user.id !== id) {
      return NextResponse.json({ success: false, error: 'Forbidden: User identity mismatch' }, { status: 403 });
    }

    const emailLower =
      typeof email === 'string' && email.trim()
        ? email.trim().toLowerCase()
        : typeof user.email === 'string' && user.email.trim()
          ? user.email.trim().toLowerCase()
          : null;

    const cleanFirstName = typeof firstName === 'string' ? firstName.trim() : '';
    const cleanLastName = typeof lastName === 'string' ? lastName.trim() : '';
    const cleanPhone = typeof phone === 'string' ? phone.trim() : '';

    // 2. Query public.users table
    const { data: existingUser, error: findUserError } = await supabaseAdmin
      .from('users')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (findUserError) {
      throw findUserError;
    }

    let profile;
    if (existingUser) {
      // Only fill empty/null profile fields; never overwrite a user's saved name
      const nextFirstName =
        existingUser.first_name && String(existingUser.first_name).trim()
          ? existingUser.first_name
          : cleanFirstName || 'Customer';
      const nextLastName =
        existingUser.last_name && String(existingUser.last_name).trim()
          ? existingUser.last_name
          : cleanLastName || '';
      const nextPhone =
        existingUser.phone && String(existingUser.phone).trim()
          ? existingUser.phone
          : cleanPhone || '';

      if (
        nextFirstName !== existingUser.first_name ||
        nextLastName !== existingUser.last_name ||
        nextPhone !== existingUser.phone
      ) {
        const { data: updatedUser, error: updateError } = await supabaseAdmin
          .from('users')
          .update({
            first_name: nextFirstName,
            last_name: nextLastName,
            phone: nextPhone
          })
          .eq('id', id)
          .select()
          .single();

        if (updateError) throw updateError;
        profile = updatedUser;
      } else {
        profile = existingUser;
      }
    } else {
      // Check for existing email under another user id before inserting
      if (emailLower) {
        const { data: emailOwner, error: emailCheckError } = await supabaseAdmin
          .from('users')
          .select('id')
          .eq('email', emailLower)
          .maybeSingle();

        if (emailCheckError) throw emailCheckError;
        if (emailOwner && emailOwner.id !== id) {
          return NextResponse.json(
            { success: false, error: 'An account with this email already exists.' },
            { status: 409 }
          );
        }
      }

      const fallbackPhoneDigits = (cleanPhone || user.phone || '').replace(/\D/g, '');
      const insertEmail =
        emailLower ||
        (fallbackPhoneDigits
          ? `${fallbackPhoneDigits}@phone.buybabu.local`
          : `${id}@phone.buybabu.local`);

      // Insert new profile record
      const { data: newUser, error: insertError } = await supabaseAdmin
        .from('users')
        .insert({
          id,
          email: insertEmail,
          password_hash: '$2b$10$devSaltPlaceholderForHashedPasswords1234567890',
          first_name: cleanFirstName || 'Customer',
          last_name: cleanLastName || '',
          phone: cleanPhone || user.phone || '',
          is_active: true
        })
        .select()
        .single();

      if (insertError) {
        if (insertError.code === '23505') {
          return NextResponse.json(
            { success: false, error: 'An account with this email already exists.' },
            { status: 409 }
          );
        }
        throw insertError;
      }
      profile = newUser;
    }

    // 3. Bind the CUSTOMER role (role_id 3)
    const { data: roleLink, error: findRoleLinkError } = await supabaseAdmin
      .from('user_roles')
      .select('*')
      .eq('user_id', id)
      .eq('role_id', 3)
      .maybeSingle();

    if (findRoleLinkError) {
      console.error('Error finding role link:', findRoleLinkError);
    }

    if (!roleLink) {
      const { error: insertRoleLinkError } = await supabaseAdmin
        .from('user_roles')
        .insert({
          user_id: id,
          role_id: 3
        });

      if (insertRoleLinkError) {
        console.error('Error inserting role link for CUSTOMER:', insertRoleLinkError);
      }
    }

    return NextResponse.json({ success: true, profile });
  } catch (err: any) {
    console.error('[Auth Sync API Error]:', err);
    return NextResponse.json({ success: false, error: err.message || 'Internal Server Error' }, { status: 500 });
  }
}
