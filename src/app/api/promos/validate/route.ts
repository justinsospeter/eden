import { NextResponse } from "next/server"
import { getSupabasePublicClient, isSupabaseConfigured } from "@/lib/supabase/server"
import { isLiveMode } from "@/lib/config/app-mode"
import { getPromotionBadge } from "@/lib/pricing/currency"

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const rawCode = String(body.code || "").trim().toUpperCase()
    const propertyId = String(body.propertyId || "").trim()
    const nights = Math.max(1, Number(body.nights || 1))
    const checkIn = String(body.checkIn || new Date().toISOString().slice(0, 10)).slice(0, 10)

    if (!rawCode) {
      return NextResponse.json(
        { ok: false, error: "Please enter a promo code to apply." },
        { status: 400 }
      )
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { ok: false, error: "Promo code validation is currently unavailable." },
        { status: 503 }
      )
    }

    const supabase = getSupabasePublicClient()
    if (!supabase) {
      return NextResponse.json(
        { ok: false, error: "Promo code validation is currently unavailable." },
        { status: 503 }
      )
    }

    let query = supabase
      .from("promotions")
      .select("*")
      .eq("kind", "promo_code")
      .eq("is_active", true)
      .ilike("code", rawCode)
      .limit(1)

    if (
      propertyId &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(propertyId)
    ) {
      query = query.eq("property_id", propertyId)
    }

    if (isLiveMode()) {
      query = query.eq("is_demo", false)
    }

    const { data: rows, error } = await query
    if (error || !rows || rows.length === 0) {
      return NextResponse.json(
        { ok: false, error: `Promo code "${rawCode}" wasn't found or is no longer active.` },
        { status: 404 }
      )
    }

    const row = rows[0]
    if (row.max_uses != null && Number(row.uses_count || 0) >= Number(row.max_uses)) {
      return NextResponse.json(
        { ok: false, error: `Promo code "${rawCode}" has reached its redemption limit.` },
        { status: 400 }
      )
    }

    if (row.start_date && checkIn < row.start_date) {
      return NextResponse.json(
        { ok: false, error: `Promo code "${rawCode}" is valid for stays starting from ${row.start_date}.` },
        { status: 400 }
      )
    }

    if (row.end_date && checkIn > row.end_date) {
      return NextResponse.json(
        { ok: false, error: `Promo code "${rawCode}" expired on ${row.end_date}.` },
        { status: 400 }
      )
    }

    const minNights = Number(row.min_nights || 1)
    if (nights < minNights) {
      return NextResponse.json(
        {
          ok: false,
          error: `Promo code "${rawCode}" requires a stay of at least ${minNights} nights.`,
        },
        { status: 400 }
      )
    }

    const promotion = {
      id: String(row.id),
      kind: "promo_code" as const,
      title: String(row.title),
      code: String(row.code),
      badgeText: row.badge_text ? String(row.badge_text) : null,
      discountType: row.discount_type as "percentage" | "fixed_usd" | "fixed_tzs",
      discountValue: Number(row.discount_value),
      minNights,
      startDate: row.start_date ? String(row.start_date) : null,
      endDate: row.end_date ? String(row.end_date) : null,
      maxUses: row.max_uses != null ? Number(row.max_uses) : null,
      usesCount: Number(row.uses_count || 0),
      isActive: true,
    }

    return NextResponse.json({
      ok: true,
      promotion,
      badge: getPromotionBadge(promotion),
    })
  } catch {
    return NextResponse.json(
      { ok: false, error: "We couldn't check that promo code right now. Please try again." },
      { status: 400 }
    )
  }
}
