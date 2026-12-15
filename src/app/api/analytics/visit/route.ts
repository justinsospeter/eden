import { NextResponse } from "next/server"
import { getSupabasePublicClient, isSupabaseConfigured } from "@/lib/supabase/server"

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function POST(request: Request) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json({ ok: true, skipped: true })
    }
    const supabase = getSupabasePublicClient()
    if (!supabase) return NextResponse.json({ ok: true, skipped: true })

    const body = await request.json().catch(() => ({}))
    const visitorId = String(body.visitorId || "").trim().slice(0, 64)
    if (visitorId.length < 6) {
      return NextResponse.json({ ok: false }, { status: 400 })
    }

    const path = String(body.path || "/").slice(0, 120)
    const rawRef = String(body.referrer || "").trim()
    let referrer = "direct"
    if (rawRef) {
      try {
        referrer = new URL(rawRef).hostname.replace(/^www\./, "").slice(0, 80) || "direct"
      } catch {
        referrer = rawRef.slice(0, 80)
      }
    }

    const deviceType =
      body.deviceType === "mobile" || body.deviceType === "tablet"
        ? body.deviceType
        : "desktop"
    const timezone = body.timezone ? String(body.timezone).slice(0, 64) : null
    const propertyId =
      typeof body.propertyId === "string" && UUID_RE.test(body.propertyId)
        ? body.propertyId
        : null

    const { error } = await supabase.from("page_visits").insert({
      property_id: propertyId,
      visitor_id: visitorId,
      path,
      referrer,
      device_type: deviceType,
      timezone,
      is_demo: false,
    })

    if (error) {
      console.error("[Eden /api/analytics/visit]", error.message)
      return NextResponse.json({ ok: false }, { status: 500 })
    }

    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 })
  }
}
