import { NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { requireAdminSession } from "@/lib/supabase/auth-server"
import { friendlyApiError } from "@/lib/errors/friendly"

export async function POST(request: Request) {
  const auth = await requireAdminSession(["owner", "manager"])
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status })
  }

  try {
    const body = await request.json()
    const type = String(body.type || "block")
    const propertyId = String(body.property_id || "")
    const startDate = String(body.start_date || "")
    const endDate = String(body.end_date || "")

    if (!propertyId || !startDate || !endDate || endDate <= startDate) {
      return NextResponse.json(
        { ok: false, error: "Please choose a valid start date and an end date after it." },
        { status: 400 }
      )
    }

    if (type === "rate_override") {
      const rate = Number(body.nightly_rate_usd || 0)
      const rateTzs =
        body.nightly_rate_tzs != null && body.nightly_rate_tzs !== ""
          ? Math.max(0, Math.round(Number(body.nightly_rate_tzs)))
          : null
      const label = String(body.label || "Seasonal Rate").trim()
      if (rate <= 0) {
        return NextResponse.json({ ok: false, error: "Please enter a nightly rate greater than zero." }, { status: 400 })
      }
      const { data, error } = await auth.supabase
        .from("rate_overrides")
        .insert({
          property_id: propertyId,
          start_date: startDate,
          end_date: endDate,
          nightly_rate_usd: rate,
          nightly_rate_tzs: rateTzs,
          label,
          is_demo: false,
        })
        .select("*")
        .single()

      if (error) {
        console.error("[Admin POST rate_override]", error.message)
        return NextResponse.json(
          { ok: false, error: friendlyApiError(error.message, "We couldn't save that custom rate right now.") },
          { status: 400 }
        )
      }
      revalidatePath("/")
      return NextResponse.json({ ok: true, item: data })
    }

    const { data, error } = await auth.supabase
      .from("blocked_dates")
      .insert({
        property_id: propertyId,
        start_date: startDate,
        end_date: endDate,
        reason: body.reason || "owner",
        label: body.label || "Owner Hold",
        is_demo: false,
      })
      .select("*")
      .single()

    if (error) {
      console.error("[Admin POST blocked_dates]", error.message)
      return NextResponse.json(
        { ok: false, error: friendlyApiError(error.message, "We couldn't block those dates right now.") },
        { status: 400 }
      )
    }

    revalidatePath("/")
    revalidatePath("/api/ical")
    return NextResponse.json({ ok: true, item: data })
  } catch {
    return NextResponse.json({ ok: false, error: "Please check the selected dates and try again." }, { status: 400 })
  }
}

export async function DELETE(request: Request) {
  const auth = await requireAdminSession(["owner", "manager"])
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status })
  }

  const { searchParams } = new URL(request.url)
  const id = searchParams.get("id")
  const type = searchParams.get("type") || "block"

  if (!id) {
    return NextResponse.json({ ok: false, error: "Please select an item to remove." }, { status: 400 })
  }

  const table = type === "rate_override" ? "rate_overrides" : "blocked_dates"
  const { error } = await auth.supabase.from(table).delete().eq("id", id)

  if (error) {
    console.error("[Admin DELETE /api/admin/calendar]", error.message)
    return NextResponse.json(
      { ok: false, error: friendlyApiError(error.message, "We couldn't remove that calendar item right now.") },
      { status: 400 }
    )
  }

  revalidatePath("/")
  revalidatePath("/api/ical")
  return NextResponse.json({ ok: true })
}
