import { NextResponse } from "next/server"
import { requireAdminSession } from "@/lib/supabase/auth-server"
import { canManageOperations, canManageUsers } from "@/lib/auth/roles"
import { getAppMode, isLiveMode } from "@/lib/config/app-mode"

export async function GET() {
  const auth = await requireAdminSession(["owner", "manager", "editor", "viewer"])
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status })
  }

  const { supabase, user, role } = auth
  const appMode = getAppMode()
  const liveOnly = isLiveMode()

  const { data: property, error: propError } = await supabase
    .from("properties")
    .select("*")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle()

  if (propError) {
    console.error("[Admin /api/admin/data]", propError.message)
    return NextResponse.json(
      { ok: false, error: "We couldn't load your property details right now. Please try again." },
      { status: 500 }
    )
  }

  if (!property) {
    return NextResponse.json(
      { ok: false, error: "Your property listing hasn't been set up yet." },
      { status: 404 }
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

  return NextResponse.json({
    ok: true,
    appMode,
    adminEmail: user.email,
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
  })
}
