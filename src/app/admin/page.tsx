import type { Metadata } from "next"
import { requireAdminSession } from "@/lib/supabase/auth-server"
import {
  canAccessSection,
  canManageOperations,
  canManageUsers,
  type AdminSectionId,
} from "@/lib/auth/roles"
import { getAppMode, isLiveMode } from "@/lib/config/app-mode"
import { AdminLogin } from "@/components/admin/admin-login"
import { AdminShell } from "@/components/admin/admin-shell"
import type { AdminPayload } from "@/components/admin/types"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Host Admin & CMS",
  robots: { index: false, follow: false },
}

export default async function EdenAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>
}) {
  const auth = await requireAdminSession(["owner", "manager", "editor", "viewer"])

  if (!auth.ok) {
    return (
      <AdminLogin
        initialError={auth.status === 403 ? auth.error : null}
      />
    )
  }

  const resolvedParams = await searchParams
  const requestedTab = resolvedParams?.tab as AdminSectionId | undefined
  const initialTab: AdminSectionId =
    requestedTab && canAccessSection(auth.role, requestedTab)
      ? requestedTab
      : "overview"

  const { supabase, user, role } = auth
  const appMode = getAppMode()
  const liveOnly = isLiveMode()

  const { data: property } = await supabase
    .from("properties")
    .select("*")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle()

  if (!property) {
    return (
      <div className="min-h-dvh bg-[#ECEDE7] text-[#171717] flex items-center justify-center p-8 font-mono">
        <div className="max-w-md border border-[#171717] p-6 space-y-3">
          <h1 className="nr-h2 text-[20px]">LISTING NOT READY</h1>
          <p className="text-[12px] text-[#171717]/80">
            Your property listing hasn&apos;t been initialized yet. Please contact support to complete setup.
          </p>
        </div>
      </div>
    )
  }

  const includeOps = canManageOperations(role)
  const includeTeam = canManageUsers(role)

  let reviewsQuery = supabase
    .from("reviews")
    .select("*")
    .eq("property_id", property.id)
    .order("created_at", { ascending: false })

  let bookingsQuery = supabase
    .from("bookings")
    .select("*")
    .eq("property_id", property.id)
    .order("check_in", { ascending: true })

  let inquiriesQuery = supabase
    .from("inquiries")
    .select("*")
    .order("created_at", { ascending: false })

  let blockedQuery = supabase
    .from("blocked_dates")
    .select("*")
    .eq("property_id", property.id)
    .order("start_date", { ascending: true })

  let rateOverridesQuery = supabase
    .from("rate_overrides")
    .select("*")
    .eq("property_id", property.id)
    .order("start_date", { ascending: true })

  let promotionsQuery = supabase
    .from("promotions")
    .select("*")
    .eq("property_id", property.id)
    .order("created_at", { ascending: false })

  if (liveOnly) {
    reviewsQuery = reviewsQuery.eq("is_demo", false)
    bookingsQuery = bookingsQuery.eq("is_demo", false)
    inquiriesQuery = inquiriesQuery.eq("is_demo", false)
    blockedQuery = blockedQuery.eq("is_demo", false)
    rateOverridesQuery = rateOverridesQuery.eq("is_demo", false)
    promotionsQuery = promotionsQuery.eq("is_demo", false)
  }

  const [
    { data: gallery },
    { data: nearby },
    { data: reviews },
    { data: bookings },
    { data: inquiries },
    { data: blockedDates },
    { data: rateOverrides },
    { data: promotions },
    { data: adminUsers },
  ] = await Promise.all([
    supabase
      .from("gallery_images")
      .select("*")
      .eq("property_id", property.id)
      .order("position", { ascending: true }),
    supabase
      .from("nearby_places")
      .select("*")
      .eq("property_id", property.id)
      .order("position", { ascending: true }),
    reviewsQuery,
    includeOps ? bookingsQuery : Promise.resolve({ data: [] }),
    includeOps ? inquiriesQuery : Promise.resolve({ data: [] }),
    blockedQuery,
    rateOverridesQuery,
    promotionsQuery,
    includeTeam
      ? supabase.from("admin_users").select("*").order("created_at", { ascending: true })
      : Promise.resolve({ data: [] }),
  ])

  const initialData: AdminPayload = {
    appMode,
    adminEmail: user.email || "admin",
    adminUserId: user.id,
    role,
    property,
    gallery: gallery || [],
    nearby: nearby || [],
    reviews: reviews || [],
    bookings: bookings || [],
    inquiries: inquiries || [],
    blockedDates: blockedDates || [],
    rateOverrides: rateOverrides || [],
    promotions: promotions || [],
    adminUsers: adminUsers || [],
  }

  return <AdminShell initialData={initialData} initialTab={initialTab} />
}
