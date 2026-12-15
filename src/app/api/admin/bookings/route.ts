import { NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { requireAdminSession } from "@/lib/supabase/auth-server"
import { isLiveMode } from "@/lib/config/app-mode"
import { friendlyApiError } from "@/lib/errors/friendly"

function generateCode(): string {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase()
  return `EDN-${rand}`
}

export async function POST(request: Request) {
  const auth = await requireAdminSession(["owner", "manager"])
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status })
  }

  try {
    const body = await request.json()
    const propertyId = String(body.property_id || "")
    const guestName = String(body.guest_name || "").trim()
    const checkIn = String(body.check_in || "")
    const checkOut = String(body.check_out || "")
    const status = String(body.status || "confirmed")

    if (!propertyId || !guestName || !checkIn || !checkOut || checkOut <= checkIn) {
      return NextResponse.json(
        { ok: false, error: "Please enter the guest's name and valid check-in and check-out dates." },
        { status: 400 }
      )
    }

    if ((status === "confirmed" || status === "checked_in") && !body.force) {
      let conflictQuery = auth.supabase
        .from("blocked_dates")
        .select("id, start_date, end_date, reason")
        .eq("property_id", propertyId)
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
            error: `Those dates overlap an unavailable period (${conflicts[0].start_date} to ${conflicts[0].end_date}). Please pick open dates.`,
          },
          { status: 409 }
        )
      }
    }

    const nights = Math.max(
      1,
      Math.round(
        (new Date(checkOut).getTime() - new Date(checkIn).getTime()) /
          (1000 * 60 * 60 * 24)
      )
    )
    const nightlyRate = Number(body.nightly_rate_usd ?? 240)
    const cleaningFee = Number(body.cleaning_fee_usd ?? 45)
    const totalUsd =
      body.total_usd != null && Number(body.total_usd) >= 0
        ? Number(body.total_usd)
        : nights * nightlyRate + cleaningFee

    const { data, error } = await auth.supabase
      .from("bookings")
      .insert({
        property_id: propertyId,
        inquiry_id: body.inquiry_id || null,
        confirmation_code: body.confirmation_code || generateCode(),
        source: body.source || "direct",
        status,
        payment_status: body.payment_status || "unpaid",
        guest_name: guestName,
        guest_email: body.guest_email || null,
        guest_phone: body.guest_phone || null,
        check_in: checkIn,
        check_out: checkOut,
        guests: Number(body.guests || 2),
        nightly_rate_usd: nightlyRate,
        cleaning_fee_usd: cleaningFee,
        total_usd: totalUsd,
        gate_code: body.gate_code || `${Math.floor(1000 + Math.random() * 9000)}#`,
        host_notes: body.host_notes || null,
        is_demo: false,
      })
      .select("*")
      .single()

    if (error) {
      console.error("[Admin POST /api/admin/bookings]", error.message)
      return NextResponse.json(
        { ok: false, error: friendlyApiError(error.message, "We couldn't save this reservation. Please check the details and try again.") },
        { status: 400 }
      )
    }

    revalidatePath("/")
    revalidatePath("/api/ical")
    return NextResponse.json({ ok: true, booking: data })
  } catch (err) {
    console.error("[Admin POST /api/admin/bookings]", err)
    return NextResponse.json({ ok: false, error: "Please check the reservation details and try again." }, { status: 400 })
  }
}

export async function PATCH(request: Request) {
  const auth = await requireAdminSession(["owner", "manager"])
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status })
  }

  try {
    const body = await request.json()
    const id = String(body.id || "")
    const patch = body.patch as Record<string, unknown>

    if (!id || !patch) {
      return NextResponse.json({ ok: false, error: "Please select a reservation to update." }, { status: 400 })
    }

    const allowed = new Set([
      "source",
      "status",
      "payment_status",
      "guest_name",
      "guest_email",
      "guest_phone",
      "check_in",
      "check_out",
      "guests",
      "nightly_rate_usd",
      "cleaning_fee_usd",
      "total_usd",
      "gate_code",
      "host_notes",
    ])
    const sanitized: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(patch)) {
      if (allowed.has(k)) sanitized[k] = v
    }

    const { data, error } = await auth.supabase
      .from("bookings")
      .update(sanitized)
      .eq("id", id)
      .select("*")
      .single()

    if (error) {
      console.error("[Admin PATCH /api/admin/bookings]", error.message)
      return NextResponse.json(
        { ok: false, error: friendlyApiError(error.message, "We couldn't update this reservation right now.") },
        { status: 400 }
      )
    }

    revalidatePath("/")
    revalidatePath("/api/ical")
    return NextResponse.json({ ok: true, booking: data })
  } catch {
    return NextResponse.json({ ok: false, error: "We couldn't update this reservation. Please try again." }, { status: 400 })
  }
}

export async function DELETE(request: Request) {
  const auth = await requireAdminSession(["owner", "manager"])
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status })
  }

  const { searchParams } = new URL(request.url)
  const id = searchParams.get("id")
  if (!id) {
    return NextResponse.json({ ok: false, error: "Please select a reservation to remove." }, { status: 400 })
  }

  const { error } = await auth.supabase.from("bookings").delete().eq("id", id)
  if (error) {
    console.error("[Admin DELETE /api/admin/bookings]", error.message)
    return NextResponse.json(
      { ok: false, error: friendlyApiError(error.message, "We couldn't delete this reservation right now.") },
      { status: 400 }
    )
  }

  revalidatePath("/")
  revalidatePath("/api/ical")
  return NextResponse.json({ ok: true })
}
