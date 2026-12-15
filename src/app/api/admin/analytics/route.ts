import { NextResponse } from "next/server"
import { requireAdminSession } from "@/lib/supabase/auth-server"
import { getAppMode, isLiveMode } from "@/lib/config/app-mode"

type VisitRow = {
  id: string
  visitor_id: string
  path: string
  referrer: string | null
  device_type: string
  timezone: string | null
  visited_at: string
}

function startOfDayUtc(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00.000Z`)
}

function endOfDayUtc(dateStr: string): Date {
  return new Date(`${dateStr}T23:59:59.999Z`)
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export async function GET(request: Request) {
  const auth = await requireAdminSession(["owner", "manager", "editor", "viewer"])
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status })
  }

  const appMode = getAppMode()
  const { searchParams } = new URL(request.url)
  const range = searchParams.get("range") || "month"
  const now = new Date()

  let fromDate: Date
  let toDate: Date = now

  if (range === "day") {
    fromDate = new Date(now.getTime() - 24 * 60 * 60 * 1000)
  } else if (range === "week") {
    fromDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
  } else if (range === "custom") {
    const f = searchParams.get("from")
    const t = searchParams.get("to")
    fromDate = f ? startOfDayUtc(f) : new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
    toDate = t ? endOfDayUtc(t) : now
  } else {
    fromDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
  }

  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
  const fetchStart = fromDate < thirtyDaysAgo ? fromDate : thirtyDaysAgo

  let query = auth.supabase
    .from("page_visits")
    .select("id, visitor_id, path, referrer, device_type, timezone, visited_at")
    .gte("visited_at", fetchStart.toISOString())
    .lte("visited_at", toDate > now ? toDate.toISOString() : now.toISOString())
    .order("visited_at", { ascending: false })
    .limit(20000)

  if (isLiveMode()) {
    query = query.eq("is_demo", false)
  }

  const { data: rows, error } = await query

  if (error) {
    console.error("[Admin /api/admin/analytics]", error.message)
    return NextResponse.json(
      { ok: false, error: "We couldn't load visitor stats right now. Please try refreshing." },
      { status: 500 }
    )
  }

  const allVisits = (rows || []) as VisitRow[]

  const computeWindow = (since: Date, until: Date) => {
    const subset = allVisits.filter((v) => {
      const t = new Date(v.visited_at).getTime()
      return t >= since.getTime() && t <= until.getTime()
    })
    const unique = new Set(subset.map((v) => v.visitor_id)).size
    return { uniqueVisitors: unique, totalOpens: subset.length, subset }
  }

  const dayStats = computeWindow(new Date(now.getTime() - 24 * 60 * 60 * 1000), now)
  const weekStats = computeWindow(new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000), now)
  const monthStats = computeWindow(thirtyDaysAgo, now)
  const activeStats = computeWindow(fromDate, toDate)

  const dayBuckets = new Map<string, { visitors: Set<string>; opens: number }>()
  const cursor = new Date(Date.UTC(fromDate.getUTCFullYear(), fromDate.getUTCMonth(), fromDate.getUTCDate()))
  const endCursor = new Date(Date.UTC(toDate.getUTCFullYear(), toDate.getUTCMonth(), toDate.getUTCDate()))
  let guard = 0
  while (cursor <= endCursor && guard < 90) {
    dayBuckets.set(isoDate(cursor), { visitors: new Set(), opens: 0 })
    cursor.setUTCDate(cursor.getUTCDate() + 1)
    guard++
  }

  const refCounts = new Map<string, number>()
  const devCounts: Record<string, number> = { desktop: 0, mobile: 0, tablet: 0 }
  const tzCounts = new Map<string, number>()

  for (const v of activeStats.subset) {
    const dKey = v.visited_at.slice(0, 10)
    const bucket = dayBuckets.get(dKey)
    if (bucket) {
      bucket.visitors.add(v.visitor_id)
      bucket.opens += 1
    }
    const ref = v.referrer || "direct"
    refCounts.set(ref, (refCounts.get(ref) || 0) + 1)
    devCounts[v.device_type] = (devCounts[v.device_type] || 0) + 1
    if (v.timezone) {
      tzCounts.set(v.timezone, (tzCounts.get(v.timezone) || 0) + 1)
    }
  }

  const dailySeries = Array.from(dayBuckets.entries()).map(([date, b]) => ({
    date,
    uniqueVisitors: b.visitors.size,
    totalOpens: b.opens,
  }))

  const topReferrers = Array.from(refCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([source, count]) => ({ source, count }))

  const topRegions = Array.from(tzCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([timezone, count]) => ({ timezone, count }))

  return NextResponse.json({
    ok: true,
    appMode,
    range,
    from: isoDate(fromDate),
    to: isoDate(toDate),
    summary: {
      day: { uniqueVisitors: dayStats.uniqueVisitors, totalOpens: dayStats.totalOpens },
      week: { uniqueVisitors: weekStats.uniqueVisitors, totalOpens: weekStats.totalOpens },
      month: { uniqueVisitors: monthStats.uniqueVisitors, totalOpens: monthStats.totalOpens },
      selected: {
        uniqueVisitors: activeStats.uniqueVisitors,
        totalOpens: activeStats.totalOpens,
      },
    },
    dailySeries,
    devices: devCounts,
    topReferrers,
    topRegions,
    recentVisits: activeStats.subset.slice(0, 20),
  })
}
