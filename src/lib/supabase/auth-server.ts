import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { normalizeAdminRole, type AdminRole } from "@/lib/auth/roles"

export async function getSupabaseServerAuthClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !key) return null

  const cookieStore = await cookies()

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          )
        } catch {
          // Server Component read-only cookie store
        }
      },
    },
  })
}

export async function requireAdminSession(
  allowedRoles: AdminRole[] = ["owner", "manager", "editor", "viewer"]
) {
  const supabase = await getSupabaseServerAuthClient()
  if (!supabase) {
    return {
      ok: false as const,
      status: 503,
      error: "The service is temporarily unavailable. Please try again shortly.",
    }
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) {
    return {
      ok: false as const,
      status: 401,
      error: "Your session has expired. Please sign in again.",
    }
  }

  const role = normalizeAdminRole(user.app_metadata?.role)
  if (!role) {
    return {
      ok: false as const,
      status: 403,
      error: "Your account doesn't have access to the host console. Please contact the property owner.",
    }
  }

  if (!allowedRoles.includes(role)) {
    return {
      ok: false as const,
      status: 403,
      error: "You don't have permission to access this section.",
    }
  }

  return {
    ok: true as const,
    supabase,
    user,
    role,
  }
}
