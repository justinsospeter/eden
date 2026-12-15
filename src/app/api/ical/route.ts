import { NextResponse } from "next/server"
import { getSupabasePublicClient } from "@/lib/supabase/server"
import { isLiveMode } from "@/lib/config/app-mode"

function formatIcalDate(isoDate: string): string {
  return isoDate.replace(/-/g, "")
}

export async function GET() {
  const supabase = getSupabasePublicClient()
  if (!supabase) {
    return new NextResponse("BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//EDEN//Availability//EN\r\nEND:VCALENDAR\r\n", {
      headers: { "Content-Type": "text/calendar; charset=utf-8" },
    })
  }

  const { data: prop } = await supabase
    .from("properties")
    .select("id, name, slug")
    .eq("is_published", true)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle()

  let blocks: Record<string, unknown>[] = []
  if (prop) {
    let query = supabase
      .from("blocked_dates")
      .select("id, start_date, end_date, reason, label, created_at")
      .eq("property_id", prop.id)
      .order("start_date", { ascending: true })

    if (isLiveMode()) {
      query = query.eq("is_demo", false)
    }
    const { data } = await query
    blocks = data || []
  }

  const nowStamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z"
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//${prop?.name || "EDEN"}//Availability Calendar//EN`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ]

  for (const b of blocks) {
    const summary =
      b.reason === "booked"
        ? `${prop?.name || "EDEN"} — Reserved`
        : `${prop?.name || "EDEN"} — Unavailable (${String(b.reason)})`
    lines.push(
      "BEGIN:VEVENT",
      `UID:${String(b.id)}@eden-masaki`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART;VALUE=DATE:${formatIcalDate(String(b.start_date))}`,
      `DTEND;VALUE=DATE:${formatIcalDate(String(b.end_date))}`,
      `SUMMARY:${summary}`,
      "STATUS:CONFIRMED",
      "END:VEVENT"
    )
  }

  lines.push("END:VCALENDAR")

  return new NextResponse(lines.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `inline; filename="${prop?.slug || "eden"}-calendar.ics"`,
      "Cache-Control": "public, max-age=300",
    },
  })
}
