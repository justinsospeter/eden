import { NextResponse } from "next/server"
import { getSupabasePublicClient, isSupabaseConfigured } from "@/lib/supabase/server"
import { isLiveMode } from "@/lib/config/app-mode"

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const guestName = String(body.guestName || "").trim()
    const guestEmail = String(body.guestEmail || "").trim()
    const guestPhone = body.guestPhone ? String(body.guestPhone).trim() : null
    const checkIn = String(body.checkIn || "").trim()
    const checkOut = String(body.checkOut || "").trim()
    const guests = Number(body.guests || 2)
    const estimatedTotalUsd = Number(body.estimatedTotalUsd || 0) || null
    const promoCode = body.promoCode ? String(body.promoCode).trim().toUpperCase().slice(0, 40) : null
    const promoTitle = body.promoTitle ? String(body.promoTitle).trim().slice(0, 120) : null
    const discountUsd = Math.max(0, Math.round(Number(body.discountUsd || 0)))
    const message = body.message ? String(body.message).trim().slice(0, 1500) : null
    const propertySlug = String(body.propertySlug || "eden-masaki").trim()

    if (guestName.length < 2) {
      return NextResponse.json(
        { ok: false, error: "Please enter your full name." },
        { status: 400 }
      )
    }
    if (!EMAIL_RE.test(guestEmail)) {
      return NextResponse.json(
        { ok: false, error: "Please enter a valid email address." },
        { status: 400 }
      )
    }
    if (!checkIn || !checkOut || new Date(checkOut) <= new Date(checkIn)) {
      return NextResponse.json(
        { ok: false, error: "Your check-out date must be after your check-in date." },
        { status: 400 }
      )
    }

    const reference = `EDN-${Math.random().toString(36).slice(2, 7).toUpperCase()}`

    if (isSupabaseConfigured()) {
      const supabase = getSupabasePublicClient()
      if (supabase) {
        const isUuid =
          typeof body.propertyId === "string" &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            body.propertyId
          )

        if (isUuid) {
          let conflictQuery = supabase
            .from("blocked_dates")
            .select("start_date, end_date")
            .eq("property_id", body.propertyId)
            .lt("start_date", checkOut)
            .gt("end_date", checkIn)
            .limit(1)

          if (isLiveMode()) {
            conflictQuery = conflictQuery.eq("is_demo", false)
          }

          const { data: conflicts } = await conflictQuery

          if (conflicts && conflicts.length > 0) {
            return NextResponse.json(
              {
                ok: false,
                error: `Those dates aren't available (${conflicts[0].start_date} to ${conflicts[0].end_date} is already reserved). Please try different dates.`,
              },
              { status: 409 }
            )
          }
        }

        const { data, error } = await supabase
          .from("inquiries")
          .insert({
            property_id: isUuid ? body.propertyId : null,
            property_slug: propertySlug,
            guest_name: guestName,
            guest_email: guestEmail,
            guest_phone: guestPhone,
            check_in: checkIn,
            check_out: checkOut,
            guests: Math.min(Math.max(1, guests), 16),
            estimated_total_usd: estimatedTotalUsd,
            promo_code: promoCode,
            promo_title: promoTitle,
            discount_usd: discountUsd,
            message,
            is_demo: false,
          })
          .select("id")
          .maybeSingle()

        if (error) {
          console.error("[Eden /api/inquiries] insert failed:", error.message)
          return NextResponse.json(
            {
              ok: false,
              error:
                "We couldn't submit your request right now. Please try again or reach out via WhatsApp.",
            },
            { status: 500 }
          )
        }

        return NextResponse.json({
          ok: true,
          persistedToSupabase: true,
          reference: data?.id ? `EDN-${String(data.id).slice(0, 6).toUpperCase()}` : reference,
        })
      }
    }

    return NextResponse.json({
      ok: true,
      persistedToSupabase: false,
      reference,
    })
  } catch (err) {
    console.error("[Eden /api/inquiries] Error:", err)
    return NextResponse.json(
      { ok: false, error: "Please check your booking details and try again." },
      { status: 400 }
    )
  }
}
