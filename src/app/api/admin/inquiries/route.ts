import { NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { requireAdminSession } from "@/lib/supabase/auth-server"
import { isLiveMode } from "@/lib/config/app-mode"
import { friendlyApiError } from "@/lib/errors/friendly"

export async function PATCH(request: Request) {
  const auth = await requireAdminSession(["owner", "manager"])
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status })
  }

  try {
    const body = await request.json()
    const id = String(body.id || "")
    if (!id) {
      return NextResponse.json({ ok: false, error: "Please select an inquiry first." }, { status: 400 })
    }

    if (body.action === "convert") {
      const propertyId = String(body.property_id || "")
      const { data: inq, error: fetchErr } = await auth.supabase
        .from("inquiries")
        .select("*")
        .eq("id", id)
        .single()

      if (fetchErr || !inq) {
        return NextResponse.json({ ok: false, error: "We couldn't find that guest inquiry." }, { status: 404 })
      }

      const targetPropId = inq.property_id || propertyId
      if (!targetPropId) {
        return NextResponse.json({ ok: false, error: "Unable to link this inquiry to your listing." }, { status: 400 })
      }

      let conflictQuery = auth.supabase
        .from("blocked_dates")
        .select("start_date, end_date, reason")
        .eq("property_id", targetPropId)
        .lt("start_date", inq.check_out)
        .gt("end_date", inq.check_in)
        .limit(1)

      if (isLiveMode()) {
        conflictQuery = conflictQuery.eq("is_demo", false)
      }

      const { data: conflicts } = await conflictQuery

      if (conflicts && conflicts.length > 0) {
        return NextResponse.json(
          {
            ok: false,
            error: `These dates are no longer open (${conflicts[0].start_date} to ${conflicts[0].end_date} is already taken).`,
          },
          { status: 409 }
        )
      }

      const nights = Math.max(
        1,
        Math.round(
          (new Date(inq.check_out).getTime() - new Date(inq.check_in).getTime()) /
            (1000 * 60 * 60 * 24)
        )
      )
      const cleaningFee = Number(body.cleaning_fee_usd ?? 45)
      const totalUsd = Number(inq.estimated_total_usd || nights * 240 + cleaningFee)
      const nightlyRate = Math.max(1, Math.round((totalUsd - cleaningFee) / nights))
      const code = `EDN-${Math.random().toString(36).slice(2, 7).toUpperCase()}`

      const { data: booking, error: bookErr } = await auth.supabase
        .from("bookings")
        .insert({
          property_id: targetPropId,
          inquiry_id: inq.id,
          confirmation_code: code,
          source: "direct",
          status: "confirmed",
          payment_status: "unpaid",
          guest_name: inq.guest_name,
          guest_email: inq.guest_email,
          guest_phone: inq.guest_phone,
          check_in: inq.check_in,
          check_out: inq.check_out,
          guests: inq.guests,
          nightly_rate_usd: nightlyRate,
          cleaning_fee_usd: cleaningFee,
          total_usd: totalUsd,
          gate_code: `${Math.floor(1000 + Math.random() * 9000)}#`,
          host_notes: inq.message || null,
          is_demo: false,
        })
        .select("*")
        .single()

      if (bookErr) {
        console.error("[Admin convert inquiry]", bookErr.message)
        return NextResponse.json(
          { ok: false, error: friendlyApiError(bookErr.message, "We couldn't convert this inquiry into a booking right now.") },
          { status: 400 }
        )
      }

      await auth.supabase
        .from("inquiries")
        .update({ status: "confirmed" })
        .eq("id", id)

      revalidatePath("/")
      revalidatePath("/api/ical")
      return NextResponse.json({ ok: true, booking })
    }

    const patch: Record<string, unknown> = {}
    if (body.status) patch.status = body.status
    if ("host_notes" in body) patch.host_notes = body.host_notes

    const { data, error } = await auth.supabase
      .from("inquiries")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single()

    if (error) {
      console.error("[Admin PATCH /api/admin/inquiries]", error.message)
      return NextResponse.json(
        { ok: false, error: friendlyApiError(error.message, "We couldn't update this inquiry right now.") },
        { status: 400 }
      )
    }

    return NextResponse.json({ ok: true, inquiry: data })
  } catch {
    return NextResponse.json({ ok: false, error: "We couldn't update this inquiry. Please try again." }, { status: 400 })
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
    return NextResponse.json({ ok: false, error: "Please select an inquiry to remove." }, { status: 400 })
  }

  const { error } = await auth.supabase.from("inquiries").delete().eq("id", id)
  if (error) {
    console.error("[Admin DELETE /api/admin/inquiries]", error.message)
    return NextResponse.json(
      { ok: false, error: friendlyApiError(error.message, "We couldn't delete this inquiry right now.") },
      { status: 400 }
    )
  }

  return NextResponse.json({ ok: true })
}
