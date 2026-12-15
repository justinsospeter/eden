"use client"

import React, { useCallback, useEffect, useState } from "react"

type RangeMode = "day" | "week" | "month" | "custom"

type AnalyticsPayload = {
  ok: boolean
  appMode: "demo" | "live"
  range: RangeMode
  from: string
  to: string
  summary: {
    day: { uniqueVisitors: number; totalOpens: number }
    week: { uniqueVisitors: number; totalOpens: number }
    month: { uniqueVisitors: number; totalOpens: number }
    selected: { uniqueVisitors: number; totalOpens: number }
  }
  dailySeries: { date: string; uniqueVisitors: number; totalOpens: number }[]
  devices: Record<string, number>
  topReferrers: { source: string; count: number }[]
  topRegions: { timezone: string; count: number }[]
  recentVisits: {
    id: string
    visitor_id: string
    path: string
    referrer: string | null
    device_type: string
    timezone: string | null
    visited_at: string
  }[]
}

function daysAgoIso(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return d.toISOString().slice(0, 10)
}

export function VisitorAnalyticsPanel() {
  const [range, setRange] = useState<RangeMode>("month")
  const [customFrom, setCustomFrom] = useState(() => daysAgoIso(14))
  const [customTo, setCustomTo] = useState(() => daysAgoIso(0))
  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadAnalytics = useCallback(
    async (mode: RangeMode, from?: string, to?: string) => {
      setLoading(true)
      setError(null)
      try {
        const params = new URLSearchParams({ range: mode })
        if (mode === "custom" && from && to) {
          params.set("from", from)
          params.set("to", to)
        }
        const res = await fetch(`/api/admin/analytics?${params.toString()}`, {
          cache: "no-store",
        })
        const json = await res.json()
        if (!res.ok || !json.ok) {
          setError(json.error || "We couldn't load visitor stats right now. Please try refreshing.")
        } else {
          setAnalytics(json)
        }
      } catch {
        setError("Unable to load visitor stats right now. Please check your connection and try again.")
      } finally {
        setLoading(false)
      }
    },
    []
  )

  useEffect(() => {
    loadAnalytics("month")
  }, [loadAnalytics])

  const selectRange = (next: RangeMode) => {
    setRange(next)
    if (next === "custom") {
      loadAnalytics("custom", customFrom, customTo)
    } else {
      loadAnalytics(next)
    }
  }

  const maxOpens = Math.max(
    1,
    ...(analytics?.dailySeries.map((d) => d.totalOpens) || [1])
  )

  const totalDevices = analytics
    ? Object.values(analytics.devices).reduce((a, b) => a + b, 0)
    : 0

  return (
    <div className="space-y-6 font-mono">
      {/* Header + Period Controls */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#171717] pb-4">
        <div>
          <p className="text-[9.5px] uppercase tracking-[0.08em] text-[#171717]/55">
            {analytics?.appMode === "live"
              ? "LIVE MODE · ACTUAL WEBSITE VISITORS ONLY"
              : "DEMO MODE · INCLUDES SAMPLE VISITOR TRAFFIC"}
          </p>
          <h2 className="nr-h2 text-[22px]">WEBSITE VISITORS</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "day", label: "Day (24h)" },
              { id: "week", label: "Week (7d)" },
              { id: "month", label: "Month (30d)" },
              { id: "custom", label: "Custom" },
            ] as { id: RangeMode; label: string }[]
          ).map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => selectRange(btn.id)}
              className={`px-3 py-1.5 text-[10px] uppercase tracking-[0.06em] border cursor-pointer ${
                range === btn.id
                  ? "bg-[#171717] text-[#ECEDE7] border-[#171717]"
                  : "border-[#171717]/40 hover:border-[#171717]"
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* Custom Date Range Bar */}
      {range === "custom" && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            loadAnalytics("custom", customFrom, customTo)
          }}
          className="border border-[#171717] bg-[#E5E6DF] p-4 flex flex-wrap items-end gap-4 text-[11px]"
        >
          <div>
            <label className="block text-[9.5px] uppercase text-[#171717]/60 mb-1">
              From Date
            </label>
            <input
              type="date"
              required
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="nr-input"
            />
          </div>
          <div>
            <label className="block text-[9.5px] uppercase text-[#171717]/60 mb-1">
              To Date
            </label>
            <input
              type="date"
              required
              min={customFrom}
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="nr-input"
            />
          </div>
          <button
            type="submit"
            className="nr-pill nr-pill-dark !py-2 !px-4 !text-[10px] cursor-pointer"
          >
            <span className="nr-pill-dot" />
            <span>APPLY CUSTOM RANGE</span>
          </button>
        </form>
      )}

      {error && (
        <div className="border border-[#D93829] p-4 text-[11.5px] text-[#D93829]">
          {error}
        </div>
      )}

      {/* 4 Summary Cards: Day, Week, Month, Selected Range */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => selectRange("day")}
          className={`text-left border p-3 sm:p-4 space-y-1 transition-colors cursor-pointer ${
            range === "day"
              ? "border-[#171717] bg-[#171717] text-[#ECEDE7]"
              : "border-[#171717] hover:bg-[#171717]/5"
          }`}
        >
          <span className="text-[9px] sm:text-[9.5px] uppercase tracking-[0.08em] opacity-60 block">
            Today (Last 24h)
          </span>
          <p className="font-display text-[24px] sm:text-[30px] leading-none">
            {analytics ? analytics.summary.day.uniqueVisitors.toLocaleString() : "—"}
          </p>
          <span className="text-[9.5px] sm:text-[10px] opacity-75 block">
            people · {analytics ? analytics.summary.day.totalOpens.toLocaleString() : 0} opens
          </span>
        </button>

        <button
          type="button"
          onClick={() => selectRange("week")}
          className={`text-left border p-3 sm:p-4 space-y-1 transition-colors cursor-pointer ${
            range === "week"
              ? "border-[#171717] bg-[#171717] text-[#ECEDE7]"
              : "border-[#171717] hover:bg-[#171717]/5"
          }`}
        >
          <span className="text-[9px] sm:text-[9.5px] uppercase tracking-[0.08em] opacity-60 block">
            This Week (7 Days)
          </span>
          <p className="font-display text-[24px] sm:text-[30px] leading-none">
            {analytics ? analytics.summary.week.uniqueVisitors.toLocaleString() : "—"}
          </p>
          <span className="text-[9.5px] sm:text-[10px] opacity-75 block">
            people · {analytics ? analytics.summary.week.totalOpens.toLocaleString() : 0} opens
          </span>
        </button>

        <button
          type="button"
          onClick={() => selectRange("month")}
          className={`text-left border p-3 sm:p-4 space-y-1 transition-colors cursor-pointer ${
            range === "month"
              ? "border-[#171717] bg-[#171717] text-[#ECEDE7]"
              : "border-[#171717] hover:bg-[#171717]/5"
          }`}
        >
          <span className="text-[9px] sm:text-[9.5px] uppercase tracking-[0.08em] opacity-60 block">
            This Month (30 Days)
          </span>
          <p className="font-display text-[24px] sm:text-[30px] leading-none">
            {analytics ? analytics.summary.month.uniqueVisitors.toLocaleString() : "—"}
          </p>
          <span className="text-[9.5px] sm:text-[10px] opacity-75 block">
            people · {analytics ? analytics.summary.month.totalOpens.toLocaleString() : 0} opens
          </span>
        </button>

        <div className="border border-[#4C9A4A] p-3 sm:p-4 space-y-1 bg-[#4C9A4A]/5">
          <span className="text-[9px] sm:text-[9.5px] uppercase tracking-[0.08em] text-[#4C9A4A] block truncate">
            {analytics ? `${analytics.from} → ${analytics.to}` : "Selected Window"}
          </span>
          <p className="font-display text-[24px] sm:text-[30px] leading-none text-[#171717]">
            {analytics ? analytics.summary.selected.uniqueVisitors.toLocaleString() : "—"}
          </p>
          <span className="text-[9.5px] sm:text-[10px] text-[#4C9A4A] block font-bold">
            unique · {analytics ? analytics.summary.selected.totalOpens.toLocaleString() : 0} opens
          </span>
        </div>
      </div>

      {/* Daily Visitors Bar Chart */}
      <div className="border border-[#171717] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="nr-h2 text-[16px]">DAILY VISITORS &amp; WEBSITE OPENS</h3>
            <p className="text-[10px] text-[#171717]/60">
              {loading ? "Refreshing traffic series..." : `${analytics?.dailySeries.length || 0} days shown`}
            </p>
          </div>
          <div className="flex items-center gap-4 text-[10px] uppercase">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[#171717]" /> Unique People
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-[#171717]/25" /> Total Opens
            </span>
          </div>
        </div>

        <div className="h-[190px] flex items-end gap-1 pt-4 border-b border-[#171717]">
          {(analytics?.dailySeries || []).map((point) => {
            const openHeight = Math.max(4, Math.round((point.totalOpens / maxOpens) * 160))
            const uniqueHeight = Math.max(
              point.uniqueVisitors > 0 ? 4 : 0,
              Math.round((point.uniqueVisitors / maxOpens) * 160)
            )
            return (
              <div
                key={point.date}
                title={`${point.date}: ${point.uniqueVisitors} unique visitors, ${point.totalOpens} opens`}
                className="flex-1 min-w-[6px] h-full flex flex-col justify-end items-center group relative"
              >
                <div
                  style={{ height: `${openHeight}px` }}
                  className="w-full bg-[#171717]/20 flex items-end justify-center relative"
                >
                  <div
                    style={{ height: `${uniqueHeight}px` }}
                    className="w-full bg-[#171717] group-hover:bg-[#4C9A4A] transition-colors"
                  />
                </div>
              </div>
            )
          })}
        </div>

        {analytics && analytics.dailySeries.length > 0 && (
          <div className="flex items-center justify-between text-[9.5px] text-[#171717]/55">
            <span>{analytics.dailySeries[0].date}</span>
            <span>
              Peak day: {Math.max(...analytics.dailySeries.map((d) => d.uniqueVisitors))} unique visitors
            </span>
            <span>{analytics.dailySeries[analytics.dailySeries.length - 1].date}</span>
          </div>
        )}
      </div>

      {/* 3-Column Breakdown: Devices, Referrers, Regions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 text-[11px]">
        <div className="border border-[#171717] p-5 space-y-3">
          <h3 className="nr-h2 text-[15px]">DEVICES</h3>
          {(["desktop", "mobile", "tablet"] as const).map((dev) => {
            const count = analytics?.devices[dev] || 0
            const pct = totalDevices > 0 ? Math.round((count / totalDevices) * 100) : 0
            return (
              <div key={dev} className="space-y-1">
                <div className="flex justify-between uppercase text-[10px]">
                  <span>{dev}</span>
                  <span className="font-bold">
                    {count} ({pct}%)
                  </span>
                </div>
                <div className="h-[3px] w-full bg-[#171717]/15">
                  <div style={{ width: `${pct}%` }} className="h-full bg-[#171717]" />
                </div>
              </div>
            )
          })}
        </div>

        <div className="border border-[#171717] p-5 space-y-2.5">
          <h3 className="nr-h2 text-[15px]">TOP SOURCES / REFERRERS</h3>
          <ul className="divide-y divide-[#171717]/15">
            {(analytics?.topReferrers || []).map((ref) => (
              <li key={ref.source} className="py-1.5 flex justify-between gap-2">
                <span className="truncate">{ref.source}</span>
                <span className="font-bold shrink-0">{ref.count}</span>
              </li>
            ))}
            {(!analytics || analytics.topReferrers.length === 0) && (
              <li className="py-2 text-[#171717]/55">No data in selected window.</li>
            )}
          </ul>
        </div>

        <div className="border border-[#171717] p-5 space-y-2.5">
          <h3 className="nr-h2 text-[15px]">VISITOR TIMEZONES</h3>
          <ul className="divide-y divide-[#171717]/15">
            {(analytics?.topRegions || []).map((reg) => (
              <li key={reg.timezone} className="py-1.5 flex justify-between gap-2">
                <span className="truncate">{reg.timezone}</span>
                <span className="font-bold shrink-0">{reg.count}</span>
              </li>
            ))}
            {(!analytics || analytics.topRegions.length === 0) && (
              <li className="py-2 text-[#171717]/55">No timezone data yet.</li>
            )}
          </ul>
        </div>
      </div>

      {/* Recent Opens Log */}
      <div className="border border-[#171717] p-4 sm:p-5 space-y-3 overflow-hidden">
        <h3 className="nr-h2 text-[15px]">RECENT WEBSITE OPENS</h3>
        <div className="overflow-x-auto max-w-full">
          <table className="w-full min-w-[440px] text-left text-[10px] sm:text-[10.5px]">
            <thead>
              <tr className="border-b border-[#171717] text-[9.5px] uppercase text-[#171717]/55">
                <th className="py-2 pr-3">Time (UTC)</th>
                <th className="py-2 pr-3">Visitor Token</th>
                <th className="py-2 pr-3">Source</th>
                <th className="py-2 pr-3">Device</th>
                <th className="py-2">Timezone</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#171717]/15">
              {(analytics?.recentVisits || []).slice(0, 12).map((v) => (
                <tr key={v.id}>
                  <td className="py-2 pr-3">{v.visited_at.replace("T", " ").slice(0, 16)}</td>
                  <td className="py-2 pr-3 font-bold">{v.visitor_id.slice(0, 12)}</td>
                  <td className="py-2 pr-3">{v.referrer || "direct"}</td>
                  <td className="py-2 pr-3 uppercase">{v.device_type}</td>
                  <td className="py-2 text-[#171717]/70">{v.timezone || "—"}</td>
                </tr>
              ))}
              {(!analytics || analytics.recentVisits.length === 0) && (
                <tr>
                  <td colSpan={5} className="py-4 text-[#171717]/60">
                    No website visits recorded in this date window yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
