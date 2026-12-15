import { NextResponse } from "next/server"
import crypto from "crypto"
import { requireAdminSession } from "@/lib/supabase/auth-server"
import { getAdminPgPool } from "@/lib/supabase/pg-admin"
import type { AdminRole } from "@/lib/auth/roles"

const VALID_ROLES = new Set<AdminRole>(["owner", "manager", "editor", "viewer"])
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function generateTempPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#%"
  const bytes = crypto.randomBytes(12)
  let out = "Edn!"
  for (let i = 0; i < 8; i++) {
    out += chars[bytes[i] % chars.length]
  }
  return out
}

// GET /api/admin/users — List all team members (Owner ONLY)
export async function GET() {
  const auth = await requireAdminSession(["owner"])
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status })
  }

  try {
    const pool = getAdminPgPool()
    const res = await pool.query(`
      select
        au.id,
        au.email,
        au.full_name,
        au.role,
        au.is_temporary,
        au.invited_by,
        au.status,
        coalesce(u.last_sign_in_at, au.last_sign_in_at) as last_sign_in_at,
        au.created_at
      from public.admin_users au
      left join auth.users u on u.id = au.id
      order by au.created_at asc
    `)
    return NextResponse.json({ ok: true, users: res.rows })
  } catch (err) {
    console.error("[Admin GET /api/admin/users]", err)
    return NextResponse.json({ ok: false, error: "We couldn't load the team list right now. Please refresh and try again." }, { status: 500 })
  }
}

// POST /api/admin/users — Invite a new user & assign their role (Owner ONLY)
export async function POST(request: Request) {
  const auth = await requireAdminSession(["owner"])
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status })
  }

  try {
    const body = await request.json()
    const email = String(body.email || "").trim().toLowerCase()
    const fullName = String(body.full_name || "").trim() || email.split("@")[0]
    const role = String(body.role || "viewer") as AdminRole
    const isTemporary = Boolean(body.is_temporary)
    const customPassword = String(body.password || "").trim()

    if (!EMAIL_RE.test(email)) {
      return NextResponse.json({ ok: false, error: "Please enter a valid email address." }, { status: 400 })
    }
    if (!VALID_ROLES.has(role)) {
      return NextResponse.json({ ok: false, error: "Please select a valid role for this team member." }, { status: 400 })
    }
    if (customPassword && customPassword.length < 8) {
      return NextResponse.json({ ok: false, error: "Temporary password must be at least 8 characters." }, { status: 400 })
    }

    const tempPassword = customPassword || generateTempPassword()
    const pool = getAdminPgPool()
    const client = await pool.connect()

    try {
      await client.query("begin")

      // Check if user already exists in auth.users
      const existing = await client.query(
        "select id from auth.users where lower(email) = $1 limit 1",
        [email]
      )

      let userId: string
      if (existing.rows.length > 0) {
        userId = existing.rows[0].id
        await client.query(
          `
          update auth.users
          set
            encrypted_password = extensions.crypt($2, extensions.gen_salt('bf')),
            email_confirmed_at = coalesce(email_confirmed_at, now()),
            raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', $3::text, 'is_temporary', $4::boolean),
            updated_at = now()
          where id = $1
          `,
          [userId, tempPassword, role, isTemporary]
        )
      } else {
        const inserted = await client.query(
          `
          with new_user as (
            insert into auth.users (
              instance_id, id, aud, role, email, encrypted_password,
              email_confirmed_at, confirmation_token, recovery_token,
              email_change_token_new, email_change,
              raw_app_meta_data, raw_user_meta_data,
              created_at, updated_at, is_sso_user
            ) values (
              '00000000-0000-0000-0000-000000000000',
              gen_random_uuid(),
              'authenticated',
              'authenticated',
              $1::text,
              extensions.crypt($2::text, extensions.gen_salt('bf')),
              now(),
              '', '', '', '',
              jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'), 'role', $3::text, 'is_temporary', $4::boolean),
              jsonb_build_object('email', $1::text, 'full_name', $5::text, 'email_verified', true, 'phone_verified', false),
              now(), now(), false
            )
            returning id
          )
          insert into auth.identities (
            id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
          )
          select
            gen_random_uuid(),
            id,
            id::text,
            jsonb_build_object('sub', id::text, 'email', $1::text, 'email_verified', true, 'phone_verified', false),
            'email',
            now(), now(), now()
          from new_user
          returning user_id as id
          `,
          [email, tempPassword, role, isTemporary, fullName]
        )
        userId = inserted.rows[0].id
      }

      const dirRes = await client.query(
        `
        insert into public.admin_users (id, email, full_name, role, is_temporary, invited_by, status)
        values ($1, $2, $3, $4, $5, $6, 'invited')
        on conflict (id) do update
          set full_name = excluded.full_name,
              role = excluded.role,
              is_temporary = excluded.is_temporary,
              invited_by = excluded.invited_by,
              status = 'invited',
              updated_at = now()
        returning *
        `,
        [userId, email, fullName, role, isTemporary, auth.user.email || "owner"]
      )

      await client.query("commit")

      return NextResponse.json({
        ok: true,
        user: dirRes.rows[0],
        credentials: {
          email,
          temporaryPassword: tempPassword,
          role,
        },
      })
    } catch (innerErr) {
      await client.query("rollback")
      throw innerErr
    } finally {
      client.release()
    }
  } catch (err) {
    console.error("[Admin POST /api/admin/users]", err)
    return NextResponse.json({ ok: false, error: "We couldn't send that invitation right now. Please try again." }, { status: 500 })
  }
}

// PATCH /api/admin/users — Update user's role or status (Owner ONLY)
export async function PATCH(request: Request) {
  const auth = await requireAdminSession(["owner"])
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status })
  }

  try {
    const body = await request.json()
    const id = String(body.id || "")
    const role = body.role ? (String(body.role) as AdminRole) : undefined
    const status = body.status ? String(body.status) : undefined

    if (!id) {
      return NextResponse.json({ ok: false, error: "Please select a team member to update." }, { status: 400 })
    }
    if (role && !VALID_ROLES.has(role)) {
      return NextResponse.json({ ok: false, error: "Please choose a valid role." }, { status: 400 })
    }
    if (id === auth.user.id && (status === "revoked" || (role && role !== "owner"))) {
      return NextResponse.json(
        { ok: false, error: "You can't downgrade or revoke your own active Owner account." },
        { status: 400 }
      )
    }

    const pool = getAdminPgPool()
    const client = await pool.connect()
    try {
      await client.query("begin")

      if (status === "revoked") {
        await client.query(
          `update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) - 'role', updated_at = now() where id = $1`,
          [id]
        )
        // Revoke active sessions immediately per Supabase security checklist
        await client.query("delete from auth.sessions where user_id = $1", [id])
      } else if (role) {
        await client.query(
          `update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', $2::text), updated_at = now() where id = $1`,
          [id, role]
        )
      }

      const updated = await client.query(
        `
        update public.admin_users
        set
          role = coalesce($2, role),
          status = coalesce($3, status),
          updated_at = now()
        where id = $1
        returning *
        `,
        [id, role || null, status || null]
      )

      await client.query("commit")
      return NextResponse.json({ ok: true, user: updated.rows[0] })
    } catch (innerErr) {
      await client.query("rollback")
      throw innerErr
    } finally {
      client.release()
    }
  } catch (err) {
    console.error("[Admin PATCH /api/admin/users]", err)
    return NextResponse.json({ ok: false, error: "We couldn't update that team member right now. Please try again." }, { status: 500 })
  }
}

// DELETE /api/admin/users?id=... — Revoke sessions & remove user (Owner ONLY)
export async function DELETE(request: Request) {
  const auth = await requireAdminSession(["owner"])
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status })
  }

  const { searchParams } = new URL(request.url)
  const id = searchParams.get("id")
  if (!id) {
    return NextResponse.json({ ok: false, error: "Please select a team member to remove." }, { status: 400 })
  }
  if (id === auth.user.id) {
    return NextResponse.json(
      { ok: false, error: "You can't remove your own active account." },
      { status: 400 }
    )
  }

  const pool = getAdminPgPool()
  const client = await pool.connect()
  try {
    await client.query("begin")
    // Revoke active sessions BEFORE deleting user
    await client.query("delete from auth.sessions where user_id = $1", [id])
    await client.query("delete from public.admin_users where id = $1", [id])
    await client.query("delete from auth.users where id = $1", [id])
    await client.query("commit")
    return NextResponse.json({ ok: true })
  } catch (err) {
    await client.query("rollback")
    console.error("[Admin DELETE /api/admin/users]", err)
    return NextResponse.json({ ok: false, error: "We couldn't remove that team member right now. Please try again." }, { status: 500 })
  } finally {
    client.release()
  }
}
