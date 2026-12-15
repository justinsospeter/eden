"use client"

import React, { useEffect, useMemo, useState } from "react"
import type {
  AdminPayload,
  BookingRow,
  InquiryRow,
  ReviewRow,
} from "./types"
import {
  canManageCms,
  canManageOperations,
  canManageUsers,
  getRoleMeta,
} from "@/lib/auth/roles"
import {
  formatActivePrice,
  formatTzs,
  formatUsd,
  getBestAutomaticOffer,
  resolveTzsAmount,
  sanitizeExchangeRate,
  tzsToUsd,
  usdToTzs,
  type PriceDisplayMode,
  type PromotionItem,
} from "@/lib/pricing/currency"

type NotifyFn = (msg: string, tone?: "ok" | "err") => void

function daysBetween(start: string, end: string): number {
  const s = new Date(`${start}T00:00:00Z`).getTime()
  const e = new Date(`${end}T00:00:00Z`).getTime()
  if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) return 0
  return Math.round((e - s) / (1000 * 60 * 60 * 24))
}

function addDaysIso(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

function statusPillClass(status: string): string {
  switch (status) {
    case "confirmed":
    case "paid":
    case "checked_in":
      return "bg-[#4C9A4A] text-[#ECEDE7] border-[#4C9A4A]"
    case "new":
    case "pending":
    case "deposit_paid":
      return "bg-[#171717] text-[#ECEDE7] border-[#171717]"
    case "cancelled":
    case "declined":
    case "refunded":
      return "bg-transparent text-[#D93829] border-[#D93829]"
    default:
      return "bg-transparent text-[#171717] border-[#171717]/40"
  }
}

/* =============================================================================
   1. DASHBOARD OVERVIEW PANEL
   ============================================================================= */
export function DashboardOverviewPanel({
  data,
  onNavigate,
}: {
  data: AdminPayload
  onNavigate: (tab: string) => void
}) {
  const todayIso = new Date().toISOString().slice(0, 10)

  const stats = useMemo(() => {
    const activeBookings = data.bookings.filter(
      (b) => b.status === "confirmed" || b.status === "checked_in" || b.status === "pending"
    )
    const confirmedRevenue = data.bookings
      .filter((b) => b.status !== "cancelled")
      .reduce((acc, b) => acc + Number(b.total_usd || 0), 0)
    const pendingInquiries = data.inquiries.filter((i) => i.status === "new").length
    const upcomingStays = activeBookings
      .filter((b) => b.check_out >= todayIso)
      .sort((a, b) => a.check_in.localeCompare(b.check_in))

    // 30-day occupancy percentage from blocked_dates
    let occupiedDays = 0
    for (let i = 0; i < 30; i++) {
      const iso = addDaysIso(i)
      const isBlocked = data.blockedDates.some(
        (b) => iso >= b.start_date && iso < b.end_date
      )
      if (isBlocked) occupiedDays++
    }
    const occupancy30d = Math.round((occupiedDays / 30) * 100)

    const directBookingsCount = data.bookings.filter(
      (b) => b.status !== "cancelled" && (b.source === "direct" || b.source === "whatsapp")
    ).length
    const estimatedFeesSaved = Math.round(
      data.bookings
        .filter((b) => b.status !== "cancelled" && b.source !== "airbnb")
        .reduce((acc, b) => acc + Number(b.total_usd || 0), 0) *
        (Number(data.property.direct_discount_pct || 12) / 100)
    )

    return {
      activeCount: activeBookings.length,
      confirmedRevenue,
      pendingInquiries,
      upcomingStays,
      nextArrival: upcomingStays[0] || null,
      occupancy30d,
      directBookingsCount,
      estimatedFeesSaved,
    }
  }, [data, todayIso])

  const showOps = canManageOperations(data.role)
  const showCms = canManageCms(data.role)
  const showUsers = canManageUsers(data.role)
  const roleMeta = getRoleMeta(data.role)

  return (
    <div className="space-y-6 font-mono">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {showOps ? (
          <>
            <div className="border border-[#171717] p-4 space-y-1">
              <span className="text-[9.5px] uppercase tracking-[0.08em] text-[#171717]/55 block">
                Pipeline Revenue
              </span>
              <p className="font-display text-[26px] leading-none">
                ${stats.confirmedRevenue.toLocaleString()}
              </p>
              <span className="text-[10px] text-[#4C9A4A] block">
                ~${stats.estimatedFeesSaved} platform fees saved
              </span>
            </div>

            <div className="border border-[#171717] p-4 space-y-1">
              <span className="text-[9.5px] uppercase tracking-[0.08em] text-[#171717]/55 block">
                Active Reservations
              </span>
              <p className="font-display text-[26px] leading-none">{stats.activeCount}</p>
              <span className="text-[10px] text-[#171717]/60 block">
                {stats.directBookingsCount} direct / WhatsApp
              </span>
            </div>

            <button
              type="button"
              onClick={() => onNavigate("inquiries")}
              className="text-left border border-[#171717] p-4 space-y-1 hover:bg-[#171717] hover:text-[#ECEDE7] transition-colors cursor-pointer"
            >
              <span className="text-[9.5px] uppercase tracking-[0.08em] opacity-60 block">
                New Inquiries
              </span>
              <p className="font-display text-[26px] leading-none">
                {stats.pendingInquiries}
              </p>
              <span className="text-[10px] opacity-70 block">
                {data.inquiries.length} total in inbox →
              </span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => onNavigate("analytics")}
              className="text-left border border-[#171717] p-4 space-y-1 hover:bg-[#171717] hover:text-[#ECEDE7] transition-colors cursor-pointer"
            >
              <span className="text-[9.5px] uppercase tracking-[0.08em] opacity-60 block">
                Visitor Monitor
              </span>
              <p className="font-display text-[22px] leading-none">LIVE TRAFFIC</p>
              <span className="text-[10px] opacity-70 block">
                Day / Week / Month / Custom →
              </span>
            </button>

            <div className="border border-[#171717] p-4 space-y-1">
              <span className="text-[9.5px] uppercase tracking-[0.08em] text-[#171717]/55 block">
                Assigned Role
              </span>
              <p className="font-display text-[22px] leading-none">{roleMeta.shortLabel}</p>
              <span className="text-[10px] text-[#4C9A4A] block">{roleMeta.label}</span>
            </div>

            <div className="border border-[#171717] p-4 space-y-1">
              <span className="text-[9.5px] uppercase tracking-[0.08em] text-[#171717]/55 block">
                Media Archive
              </span>
              <p className="font-display text-[26px] leading-none">{data.gallery.length}</p>
              <span className="text-[10px] text-[#171717]/60 block">
                {data.property.spaces.length} spaces · {data.nearby.length} map pins
              </span>
            </div>
          </>
        )}

        <button
          type="button"
          onClick={() => onNavigate(showOps ? "calendar" : "analytics")}
          className="text-left border border-[#171717] p-4 space-y-1 hover:bg-[#171717] hover:text-[#ECEDE7] transition-colors cursor-pointer"
        >
          <span className="text-[9.5px] uppercase tracking-[0.08em] opacity-60 block">
            30-Day Occupancy
          </span>
          <p className="font-display text-[26px] leading-none">{stats.occupancy30d}%</p>
          <span className="text-[10px] opacity-70 block">
            {data.blockedDates.length} active calendar blocks →
          </span>
        </button>

        <div className="border border-[#171717] p-4 space-y-1">
          <span className="text-[9.5px] uppercase tracking-[0.08em] text-[#171717]/55 block">
            Live Base Rate ({(data.property.price_display_mode === "tzs" ? "TZS" : "USD")})
          </span>
          {(() => {
            const mode: PriceDisplayMode = data.property.price_display_mode === "tzs" ? "tzs" : "usd"
            const rate = sanitizeExchangeRate(data.property.usd_to_tzs_rate)
            const auto = data.property.auto_convert_currency !== false
            const usd = Number(data.property.nightly_rate_usd)
            const tzs = resolveTzsAmount(usd, data.property.nightly_rate_tzs, rate, auto)
            const promoItems: PromotionItem[] = (data.promotions || []).map((p) => ({
              id: p.id,
              kind: p.kind,
              title: p.title,
              code: p.code,
              badgeText: p.badge_text,
              discountType: p.discount_type,
              discountValue: Number(p.discount_value),
              minNights: Number(p.min_nights || 1),
              startDate: p.start_date,
              endDate: p.end_date,
              maxUses: p.max_uses,
              usesCount: Number(p.uses_count || 0),
              isActive: p.is_active,
            }))
            const offer = getBestAutomaticOffer(promoItems, usd, tzs, rate, { forDisplayBanner: true })
            if (offer) {
              return (
                <>
                  <div className="flex flex-wrap items-baseline gap-1.5">
                    <span className="text-[12px] text-[#171717]/45 line-through">
                      {formatActivePrice(usd, tzs, mode, { compactTzs: true })}
                    </span>
                    <p className="font-display text-[22px] sm:text-[24px] leading-none">
                      {formatActivePrice(offer.finalUsd, offer.finalTzs, mode, { compactTzs: true })}
                    </p>
                  </div>
                  <span className="text-[9.5px] text-[#4C9A4A] block uppercase">
                    {offer.badge} active · ★ {Number(data.property.rating).toFixed(2)}
                  </span>
                </>
              )
            }
            return (
              <>
                <p className="font-display text-[24px] leading-none">
                  {formatActivePrice(usd, tzs, mode, { compactTzs: true })}
                </p>
                <span className="text-[10px] text-[#171717]/60 block">
                  ★ {Number(data.property.rating).toFixed(2)} ({data.property.review_count})
                </span>
              </>
            )
          })()}
        </div>
      </div>

      {/* Role-Scoped Operations Spotlight + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {showOps ? (
          <div className="lg:col-span-7 border border-[#171717] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#171717]/20 pb-3">
              <div>
                <p className="text-[9.5px] uppercase tracking-[0.08em] text-[#171717]/55">
                  NEXT SCHEDULED CHECK-IN
                </p>
                <h3 className="nr-h2 text-[18px] mt-0.5">
                  {stats.nextArrival ? stats.nextArrival.guest_name : "NO UPCOMING ARRIVALS"}
                </h3>
              </div>
              {stats.nextArrival && (
                <span
                  className={`px-2 py-0.5 text-[9.5px] uppercase border ${statusPillClass(
                    stats.nextArrival.status
                  )}`}
                >
                  {stats.nextArrival.status} · {stats.nextArrival.payment_status}
                </span>
              )}
            </div>

            {stats.nextArrival ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
                <div>
                  <span className="text-[9.5px] uppercase text-[#171717]/50 block">Dates</span>
                  <span className="font-bold">
                    {stats.nextArrival.check_in} → {stats.nextArrival.check_out}
                  </span>
                </div>
                <div>
                  <span className="text-[9.5px] uppercase text-[#171717]/50 block">Stay</span>
                  <span>
                    {daysBetween(stats.nextArrival.check_in, stats.nextArrival.check_out)} nights ·{" "}
                    {stats.nextArrival.guests} guests
                  </span>
                </div>
                <div>
                  <span className="text-[9.5px] uppercase text-[#171717]/50 block">Gate Code</span>
                  <span className="font-bold text-[#4C9A4A]">
                    {stats.nextArrival.gate_code || "Pending"}
                  </span>
                </div>
                <div>
                  <span className="text-[9.5px] uppercase text-[#171717]/50 block">Total</span>
                  <span className="font-bold">${stats.nextArrival.total_usd} USD</span>
                </div>
                {stats.nextArrival.host_notes && (
                  <div className="col-span-2 sm:col-span-4 border-t border-[#171717]/15 pt-2.5 text-[#171717]/75">
                    <strong className="text-[#171717]">Prep note:</strong> {stats.nextArrival.host_notes}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-[11.5px] text-[#171717]/65">
                Calendar is wide open. Create a reservation or convert a guest inquiry.
              </p>
            )}
          </div>
        ) : (
          <div className="lg:col-span-7 border border-[#171717] p-5 space-y-3">
            <p className="text-[9.5px] uppercase tracking-[0.08em] text-[#171717]/55">
              ROLE PERMISSIONS ({roleMeta.shortLabel})
            </p>
            <h3 className="nr-h2 text-[18px]">{roleMeta.label}</h3>
            <p className="text-[11.5px] text-[#171717]/75 leading-relaxed">
              {roleMeta.description}
            </p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 text-[11px]">
              {roleMeta.permissions.map((p) => (
                <li key={p} className="border border-[#171717]/25 px-3 py-2">
                  • {p}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="lg:col-span-5 border border-[#171717] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[9.5px] uppercase tracking-[0.08em] text-[#171717]/55">
              QUICK ACTIONS
            </p>
            <h3 className="nr-h2 text-[18px]">{data.property.name} · LIVE WORKSPACE</h3>
            <p className="text-[11px] text-[#171717]/70 leading-relaxed">
              {data.gallery.length} gallery photos · {data.property.spaces.length} spaces ·{" "}
              {data.nearby.length} map pins · {data.property.faqs.length} FAQs ·{" "}
              {data.reviews.length} reviews.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[10px]">
            <button
              type="button"
              onClick={() => onNavigate("analytics")}
              className="border border-[#171717] py-2 px-3 uppercase tracking-[0.06em] hover:bg-[#171717] hover:text-[#ECEDE7] cursor-pointer"
            >
              Visitor Monitor →
            </button>
            {showCms && (
              <button
                type="button"
                onClick={() => onNavigate("cms-identity")}
                className="border border-[#171717] py-2 px-3 uppercase tracking-[0.06em] hover:bg-[#171717] hover:text-[#ECEDE7] cursor-pointer"
              >
                Edit Hero &amp; CMS →
              </button>
            )}
            {showOps && (
              <button
                type="button"
                onClick={() => onNavigate("bookings")}
                className="border border-[#171717] py-2 px-3 uppercase tracking-[0.06em] hover:bg-[#171717] hover:text-[#ECEDE7] cursor-pointer"
              >
                Manage Bookings →
              </button>
            )}
            {showUsers && (
              <button
                type="button"
                onClick={() => onNavigate("users")}
                className="border border-[#171717] py-2 px-3 uppercase tracking-[0.06em] hover:bg-[#171717] hover:text-[#ECEDE7] cursor-pointer"
              >
                Invite Team →
              </button>
            )}
            {showCms && !showUsers && (
              <button
                type="button"
                onClick={() => onNavigate("cms-gallery")}
                className="border border-[#171717] py-2 px-3 uppercase tracking-[0.06em] hover:bg-[#171717] hover:text-[#ECEDE7] cursor-pointer"
              >
                Manage Photos →
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Recent Inquiries & Upcoming Bookings (Operations Roles Only) */}
      {showOps && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="border border-[#171717] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="nr-h2 text-[16px]">RECENT INQUIRIES</h3>
              <button
                type="button"
                onClick={() => onNavigate("inquiries")}
                className="text-[10px] uppercase underline cursor-pointer"
              >
                Open Inbox →
              </button>
            </div>
            <div className="divide-y divide-[#171717]/15">
              {data.inquiries.slice(0, 4).map((inq) => (
                <div key={inq.id} className="py-2.5 flex items-center justify-between gap-3 text-[11px]">
                  <div className="min-w-0">
                    <p className="font-bold truncate">{inq.guest_name}</p>
                    <p className="text-[10px] text-[#171717]/60">
                      {inq.check_in} → {inq.check_out} · {inq.guests} guests · $
                      {inq.estimated_total_usd || "—"}
                    </p>
                  </div>
                  <span className={`px-2 py-0.5 text-[9px] uppercase border shrink-0 ${statusPillClass(inq.status)}`}>
                    {inq.status}
                  </span>
                </div>
              ))}
              {data.inquiries.length === 0 && (
                <p className="py-4 text-[11px] text-[#171717]/55">No inquiries yet.</p>
              )}
            </div>
          </div>

          <div className="border border-[#171717] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="nr-h2 text-[16px]">UPCOMING RESERVATIONS</h3>
              <button
                type="button"
                onClick={() => onNavigate("bookings")}
                className="text-[10px] uppercase underline cursor-pointer"
              >
                Manage All →
              </button>
            </div>
            <div className="divide-y divide-[#171717]/15">
              {stats.upcomingStays.slice(0, 4).map((b) => (
                <div key={b.id} className="py-2.5 flex items-center justify-between gap-3 text-[11px]">
                  <div className="min-w-0">
                    <p className="font-bold truncate">
                      {b.confirmation_code} · {b.guest_name}
                    </p>
                    <p className="text-[10px] text-[#171717]/60">
                      {b.check_in} → {b.check_out} · {b.source.toUpperCase()} · ${b.total_usd}
                    </p>
                  </div>
                  <span className={`px-2 py-0.5 text-[9px] uppercase border shrink-0 ${statusPillClass(b.status)}`}>
                    {b.status}
                  </span>
                </div>
              ))}
              {stats.upcomingStays.length === 0 && (
                <p className="py-4 text-[11px] text-[#171717]/55">No upcoming stays.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* =============================================================================
   2. BOOKINGS & RESERVATIONS PANEL
   ============================================================================= */
export function BookingsPanel({
  data,
  onReload,
  notify,
}: {
  data: AdminPayload
  onReload: () => Promise<void>
  notify: NotifyFn
}) {
  const [filterStatus, setFilterStatus] = useState<string>("all")
  const [search, setSearch] = useState("")
  const [showNew, setShowNew] = useState(false)
  const [saving, setSaving] = useState(false)

  const [form, setForm] = useState({
    guest_name: "",
    guest_email: "",
    guest_phone: "",
    source: "direct" as BookingRow["source"],
    status: "confirmed" as BookingRow["status"],
    payment_status: "unpaid" as BookingRow["payment_status"],
    check_in: addDaysIso(50),
    check_out: addDaysIso(54),
    guests: 2,
    nightly_rate_usd: data.property.nightly_rate_usd,
    cleaning_fee_usd: data.property.cleaning_fee_usd,
    gate_code: `${Math.floor(1000 + Math.random() * 9000)}#`,
    host_notes: "",
  })

  const filtered = useMemo(() => {
    return data.bookings.filter((b) => {
      if (filterStatus !== "all" && b.status !== filterStatus) return false
      if (search.trim()) {
        const q = search.toLowerCase()
        return (
          b.guest_name.toLowerCase().includes(q) ||
          b.confirmation_code.toLowerCase().includes(q) ||
          (b.guest_email || "").toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [data.bookings, filterStatus, search])

  const createBooking = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const nights = Math.max(1, daysBetween(form.check_in, form.check_out))
      const total_usd = nights * Number(form.nightly_rate_usd) + Number(form.cleaning_fee_usd)
      const res = await fetch("/api/admin/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          property_id: data.property.id,
          total_usd,
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        notify(json.error || "We couldn't save this reservation. Please try again.", "err")
      } else {
        notify(`Reservation ${json.booking.confirmation_code} created & synced to calendar.`)
        setShowNew(false)
        setForm((f) => ({ ...f, guest_name: "", guest_email: "", guest_phone: "", host_notes: "" }))
        await onReload()
      }
    } finally {
      setSaving(false)
    }
  }

  const updateBooking = async (id: string, patch: Partial<BookingRow>) => {
    const res = await fetch("/api/admin/bookings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, patch }),
    })
    const json = await res.json()
    if (!res.ok || !json.ok) {
      notify(json.error || "We couldn't update this reservation right now.", "err")
    } else {
      notify("Reservation updated & availability synced.")
      await onReload()
    }
  }

  const deleteBooking = async (id: string, code: string) => {
    if (!confirm(`Delete booking ${code}? This will also release its blocked calendar dates.`)) return
    const res = await fetch(`/api/admin/bookings?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    })
    const json = await res.json()
    if (!res.ok || !json.ok) {
      notify(json.error || "We couldn't delete this reservation right now.", "err")
    } else {
      notify(`Booking ${code} deleted.`)
      await onReload()
    }
  }

  return (
    <div className="space-y-5 font-mono">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {["all", "confirmed", "pending", "checked_in", "completed", "cancelled"].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilterStatus(st)}
              className={`px-3 py-1.5 text-[10px] uppercase tracking-[0.06em] border cursor-pointer ${
                filterStatus === st
                  ? "bg-[#171717] text-[#ECEDE7] border-[#171717]"
                  : "border-[#171717]/35 hover:border-[#171717]"
              }`}
            >
              {st.replace("_", " ")}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search guest or code..."
            className="border border-[#171717] bg-transparent px-3 py-1.5 text-[11px] flex-1 min-w-[140px] sm:flex-none sm:w-[200px]"
          />
          <button
            type="button"
            onClick={() => setShowNew((v) => !v)}
            className="nr-pill nr-pill-dark !py-2 !px-3.5 sm:!px-4 !text-[9.5px] sm:!text-[10px] shrink-0 cursor-pointer"
          >
            <span className="nr-pill-dot" />
            <span>{showNew ? "CLOSE" : "+ RESERVATION"}</span>
          </button>
        </div>
      </div>

      {/* Create Reservation Form */}
      {showNew && (
        <form onSubmit={createBooking} className="border border-[#171717] p-5 space-y-4 bg-[#E5E6DF]">
          <div className="flex items-center justify-between border-b border-[#171717]/25 pb-2">
            <h3 className="nr-h2 text-[16px]">CREATE MANUAL / DIRECT / AIRBNB RESERVATION</h3>
            <span className="text-[10px] text-[#4C9A4A]">
              Auto-syncs confirmed stays to availability calendar &amp; iCal
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-[9.5px] uppercase text-[#171717]/60">Guest Name *</label>
              <input
                required
                value={form.guest_name}
                onChange={(e) => setForm({ ...form, guest_name: e.target.value })}
                placeholder="Neema & Marcus"
                className="nr-input"
              />
            </div>
            <div>
              <label className="block text-[9.5px] uppercase text-[#171717]/60">Email</label>
              <input
                type="email"
                value={form.guest_email}
                onChange={(e) => setForm({ ...form, guest_email: e.target.value })}
                placeholder="guest@example.com"
                className="nr-input"
              />
            </div>
            <div>
              <label className="block text-[9.5px] uppercase text-[#171717]/60">Phone / WhatsApp</label>
              <input
                value={form.guest_phone}
                onChange={(e) => setForm({ ...form, guest_phone: e.target.value })}
                placeholder="+255 7XX..."
                className="nr-input"
              />
            </div>
            <div>
              <label className="block text-[9.5px] uppercase text-[#171717]/60">Check-in *</label>
              <input
                type="date"
                required
                value={form.check_in}
                onChange={(e) => setForm({ ...form, check_in: e.target.value })}
                className="nr-input"
              />
            </div>
            <div>
              <label className="block text-[9.5px] uppercase text-[#171717]/60">Check-out *</label>
              <input
                type="date"
                required
                min={form.check_in}
                value={form.check_out}
                onChange={(e) => setForm({ ...form, check_out: e.target.value })}
                className="nr-input"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Guests</label>
                <input
                  type="number"
                  min={1}
                  max={16}
                  value={form.guests}
                  onChange={(e) => setForm({ ...form, guests: Number(e.target.value) })}
                  className="nr-input"
                />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Source</label>
                <select
                  value={form.source}
                  onChange={(e) => setForm({ ...form, source: e.target.value as BookingRow["source"] })}
                  className="nr-input bg-transparent"
                >
                  <option value="direct">Direct</option>
                  <option value="airbnb">Airbnb</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="owner">Owner</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[9.5px] uppercase text-[#171717]/60">Nightly USD</label>
              <input
                type="number"
                min={0}
                value={form.nightly_rate_usd}
                onChange={(e) => setForm({ ...form, nightly_rate_usd: Number(e.target.value) })}
                className="nr-input"
              />
            </div>
            <div>
              <label className="block text-[9.5px] uppercase text-[#171717]/60">Cleaning Fee USD</label>
              <input
                type="number"
                min={0}
                value={form.cleaning_fee_usd}
                onChange={(e) => setForm({ ...form, cleaning_fee_usd: Number(e.target.value) })}
                className="nr-input"
              />
            </div>
            <div>
              <label className="block text-[9.5px] uppercase text-[#171717]/60">Smart-Lock Gate Code</label>
              <input
                value={form.gate_code}
                onChange={(e) => setForm({ ...form, gate_code: e.target.value })}
                className="nr-input"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[9.5px] uppercase text-[#171717]/60">Host Preparation Notes</label>
              <input
                value={form.host_notes}
                onChange={(e) => setForm({ ...form, host_notes: e.target.value })}
                placeholder="Airport pickup, crib setup, dietary notes..."
                className="nr-input"
              />
            </div>
          </div>
          <div className="flex items-center justify-between pt-2">
            <span className="text-[11px] font-bold">
              Estimated Total: $
              {Math.max(1, daysBetween(form.check_in, form.check_out)) * form.nightly_rate_usd +
                form.cleaning_fee_usd}{" "}
              USD ({Math.max(1, daysBetween(form.check_in, form.check_out))} nights)
            </span>
            <button
              type="submit"
              disabled={saving}
              className="nr-pill nr-pill-dark !py-2 !px-5 !text-[10px] cursor-pointer"
            >
              <span className="nr-pill-dot" />
              <span>{saving ? "SAVING..." : "SAVE RESERVATION"}</span>
            </button>
          </div>
        </form>
      )}

      {/* Reservations List */}
      <div className="space-y-3">
        {filtered.map((b) => {
          const nights = daysBetween(b.check_in, b.check_out)
          return (
            <div
              key={b.id}
              className="border border-[#171717] p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center text-[11px]"
            >
              <div className="lg:col-span-3 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[12px]">{b.confirmation_code}</span>
                  <span className="px-1.5 py-0.5 border border-[#171717]/30 text-[9px] uppercase">
                    {b.source}
                  </span>
                </div>
                <p className="font-display text-[14px] uppercase">{b.guest_name}</p>
                <p className="text-[10px] text-[#171717]/65 truncate">
                  {b.guest_email || "No email"} {b.guest_phone ? `· ${b.guest_phone}` : ""}
                </p>
              </div>

              <div className="lg:col-span-3 space-y-1">
                <p className="font-bold">
                  {b.check_in} → {b.check_out}
                </p>
                <p className="text-[10px] text-[#171717]/65">
                  {nights} nights · {b.guests} guests · ${b.nightly_rate_usd}/nt + ${b.cleaning_fee_usd} prep
                </p>
                <p className="font-bold text-[12px]">Total: ${b.total_usd} USD</p>
              </div>

              <div className="lg:col-span-3 space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-[9.5px] uppercase text-[#171717]/55">Gate Code:</span>
                  <input
                    defaultValue={b.gate_code || ""}
                    onBlur={(e) => {
                      if (e.target.value !== (b.gate_code || "")) {
                        updateBooking(b.id, { gate_code: e.target.value })
                      }
                    }}
                    className="border-b border-[#171717]/40 bg-transparent text-[11px] font-bold text-[#4C9A4A] w-20 focus:outline-none focus:border-[#171717]"
                  />
                </div>
                <input
                  defaultValue={b.host_notes || ""}
                  placeholder="Add host note..."
                  onBlur={(e) => {
                    if (e.target.value !== (b.host_notes || "")) {
                      updateBooking(b.id, { host_notes: e.target.value })
                    }
                  }}
                  className="w-full border-b border-[#171717]/25 bg-transparent text-[10.5px] text-[#171717]/80 focus:outline-none focus:border-[#171717]"
                />
              </div>

              <div className="lg:col-span-3 flex flex-wrap items-center lg:justify-end gap-2">
                <select
                  aria-label="Booking status"
                  value={b.status}
                  onChange={(e) =>
                    updateBooking(b.id, { status: e.target.value as BookingRow["status"] })
                  }
                  className={`px-2 py-1 text-[9.5px] uppercase border cursor-pointer ${statusPillClass(
                    b.status
                  )}`}
                >
                  <option value="pending" className="text-[#171717] bg-[#ECEDE7]">Pending</option>
                  <option value="confirmed" className="text-[#171717] bg-[#ECEDE7]">Confirmed</option>
                  <option value="checked_in" className="text-[#171717] bg-[#ECEDE7]">Checked In</option>
                  <option value="completed" className="text-[#171717] bg-[#ECEDE7]">Completed</option>
                  <option value="cancelled" className="text-[#171717] bg-[#ECEDE7]">Cancelled</option>
                </select>

                <select
                  aria-label="Payment status"
                  value={b.payment_status}
                  onChange={(e) =>
                    updateBooking(b.id, {
                      payment_status: e.target.value as BookingRow["payment_status"],
                    })
                  }
                  className="px-2 py-1 text-[9.5px] uppercase border border-[#171717]/40 bg-[#ECEDE7] cursor-pointer"
                >
                  <option value="unpaid">Unpaid</option>
                  <option value="deposit_paid">Deposit Paid</option>
                  <option value="paid">Paid</option>
                  <option value="refunded">Refunded</option>
                </select>

                <button
                  type="button"
                  onClick={() => deleteBooking(b.id, b.confirmation_code)}
                  className="px-2 py-1 text-[9.5px] uppercase border border-[#D93829]/60 text-[#D93829] hover:bg-[#D93829] hover:text-[#ECEDE7] cursor-pointer"
                >
                  Del
                </button>
              </div>
            </div>
          )
        })}

        {filtered.length === 0 && (
          <div className="border border-[#171717]/30 p-8 text-center text-[11.5px] text-[#171717]/60">
            No bookings match this filter.
          </div>
        )}
      </div>
    </div>
  )
}

/* =============================================================================
   3. INQUIRIES INBOX PANEL (With One-Click Convert to Booking)
   ============================================================================= */
export function InquiriesPanel({
  data,
  onReload,
  notify,
}: {
  data: AdminPayload
  onReload: () => Promise<void>
  notify: NotifyFn
}) {
  const [busyId, setBusyId] = useState<string | null>(null)

  const updateInquiry = async (id: string, patch: { status?: InquiryRow["status"]; host_notes?: string }) => {
    setBusyId(id)
    try {
      const res = await fetch("/api/admin/inquiries", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...patch }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        notify(json.error || "We couldn't update that inquiry right now.", "err")
      } else {
        notify("Inquiry updated.")
        await onReload()
      }
    } finally {
      setBusyId(null)
    }
  }

  const convertToBooking = async (inq: InquiryRow) => {
    setBusyId(inq.id)
    try {
      const res = await fetch("/api/admin/inquiries", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: inq.id,
          action: "convert",
          property_id: data.property.id,
          cleaning_fee_usd: data.property.cleaning_fee_usd,
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        notify(json.error || "We couldn't convert that inquiry right now.", "err")
      } else {
        notify(`Converted to Confirmed Booking ${json.booking.confirmation_code}! Dates blocked automatically.`)
        await onReload()
      }
    } finally {
      setBusyId(null)
    }
  }

  const deleteInquiry = async (id: string) => {
    if (!confirm("Delete this inquiry permanently?")) return
    const res = await fetch(`/api/admin/inquiries?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    })
    if (res.ok) {
      notify("Inquiry removed.")
      await onReload()
    }
  }

  return (
    <div className="space-y-4 font-mono">
      <div className="flex items-center justify-between">
        <p className="text-[11px] text-[#171717]/70">
          Direct booking inquiries submitted from the public {data.property.name} website.
        </p>
        <span className="text-[10px] uppercase tracking-[0.06em] text-[#171717]/55">
          {data.inquiries.length} Total Inquiries
        </span>
      </div>

      {data.inquiries.map((inq) => {
        const nights = daysBetween(inq.check_in, inq.check_out)
        const waPhone = (inq.guest_phone || "").replace(/\D/g, "")
        return (
          <div key={inq.id} className="border border-[#171717] p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2.5">
                  <h3 className="font-display text-[16px] uppercase">{inq.guest_name}</h3>
                  <span className={`px-2 py-0.5 text-[9px] uppercase border ${statusPillClass(inq.status)}`}>
                    {inq.status}
                  </span>
                </div>
                <p className="text-[11px] text-[#171717]/70 mt-0.5">
                  {inq.guest_email} {inq.guest_phone ? `· ${inq.guest_phone}` : ""}
                </p>
              </div>
              <div className="text-right text-[11px]">
                <p className="font-bold">
                  {inq.check_in} → {inq.check_out} ({nights} nights · {inq.guests} guests)
                </p>
                <p className="text-[#4C9A4A] font-bold">
                  Est. Direct Total: ${inq.estimated_total_usd || "—"} USD
                </p>
                {(inq.promo_code || inq.promo_title || (inq.discount_usd && inq.discount_usd > 0)) && (
                  <p className="text-[9.5px] uppercase text-[#4C9A4A] mt-0.5">
                    {inq.promo_code ? `Code ${inq.promo_code}` : inq.promo_title || "Offer"}
                    {inq.discount_usd ? ` (−$${inq.discount_usd})` : ""}
                  </p>
                )}
              </div>
            </div>

            {inq.message && (
              <p className="border-l-2 border-[#171717] pl-3 py-1 text-[11.5px] leading-relaxed text-[#171717]/85">
                &ldquo;{inq.message}&rdquo;
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#171717]/15">
              <div className="flex flex-wrap items-center gap-2 text-[10px]">
                {inq.status !== "confirmed" && (
                  <button
                    type="button"
                    disabled={busyId === inq.id}
                    onClick={() => convertToBooking(inq)}
                    className="px-3 py-1.5 bg-[#4C9A4A] text-[#ECEDE7] uppercase tracking-[0.06em] hover:opacity-90 cursor-pointer disabled:opacity-45"
                  >
                    ✓ Convert to Confirmed Booking
                  </button>
                )}
                <a
                  href={`mailto:${inq.guest_email}?subject=${encodeURIComponent(
                    `${data.property.name} Stay Inquiry (${inq.check_in} to ${inq.check_out})`
                  )}`}
                  className="px-3 py-1.5 border border-[#171717] uppercase hover:bg-[#171717] hover:text-[#ECEDE7]"
                >
                  Email Guest ↗
                </a>
                {waPhone && (
                  <a
                    href={`https://wa.me/${waPhone}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 border border-[#171717] uppercase hover:bg-[#171717] hover:text-[#ECEDE7]"
                  >
                    WhatsApp ↗
                  </a>
                )}
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label="Inquiry status"
                  value={inq.status}
                  disabled={busyId === inq.id}
                  onChange={(e) =>
                    updateInquiry(inq.id, { status: e.target.value as InquiryRow["status"] })
                  }
                  className="border border-[#171717]/40 bg-[#ECEDE7] px-2 py-1 text-[10px] uppercase cursor-pointer"
                >
                  <option value="new">New</option>
                  <option value="replied">Replied</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="declined">Declined</option>
                </select>
                <button
                  type="button"
                  onClick={() => deleteInquiry(inq.id)}
                  className="px-2 py-1 text-[10px] uppercase border border-[#D93829]/60 text-[#D93829] hover:bg-[#D93829] hover:text-[#ECEDE7] cursor-pointer"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )
      })}

      {data.inquiries.length === 0 && (
        <div className="border border-[#171717]/30 p-10 text-center text-[11.5px] text-[#171717]/60">
          No guest inquiries yet. Inquiries submitted via the Booking Drawer on the live site appear here immediately.
        </div>
      )}
    </div>
  )
}

/* =============================================================================
   4. AVAILABILITY CALENDAR, BLOCKED DATES, RATE OVERRIDES & ICAL SYNC
   ============================================================================= */
export function CalendarPanel({
  data,
  onReload,
  notify,
}: {
  data: AdminPayload
  onReload: () => Promise<void>
  notify: NotifyFn
}) {
  const [monthOffset, setMonthOffset] = useState(0)
  const [blockForm, setBlockForm] = useState({
    start_date: addDaysIso(40),
    end_date: addDaysIso(43),
    reason: "owner" as "owner" | "maintenance" | "airbnb_sync",
    label: "Owner Stay",
  })
  const initialRate = sanitizeExchangeRate(data.property.usd_to_tzs_rate)
  const initialAuto = data.property.auto_convert_currency !== false
  const initialMode: PriceDisplayMode =
    data.property.price_display_mode === "tzs" ? "tzs" : "usd"

  const [rateForm, setRateForm] = useState({
    start_date: addDaysIso(55),
    end_date: addDaysIso(62),
    nightly_rate_usd: 295,
    nightly_rate_tzs: usdToTzs(295, initialRate),
    label: "Holiday Peak Rate",
  })
  const [icalUrl, setIcalUrl] = useState(data.property.ical_import_url || "")
  const [pricingForm, setPricingForm] = useState({
    price_display_mode: initialMode,
    usd_to_tzs_rate: initialRate,
    auto_convert_currency: initialAuto,
    nightly_rate_usd: data.property.nightly_rate_usd,
    nightly_rate_tzs: resolveTzsAmount(
      data.property.nightly_rate_usd,
      data.property.nightly_rate_tzs,
      initialRate,
      initialAuto
    ),
    cleaning_fee_usd: data.property.cleaning_fee_usd,
    cleaning_fee_tzs: resolveTzsAmount(
      data.property.cleaning_fee_usd,
      data.property.cleaning_fee_tzs,
      initialRate,
      initialAuto
    ),
    min_nights: data.property.min_nights,
    direct_discount_pct: data.property.direct_discount_pct,
    weekly_discount_pct: data.property.weekly_discount_pct,
  })
  const [savingPrice, setSavingPrice] = useState(false)

  useEffect(() => {
    const r = sanitizeExchangeRate(data.property.usd_to_tzs_rate)
    const auto = data.property.auto_convert_currency !== false
    const mode: PriceDisplayMode =
      data.property.price_display_mode === "tzs" ? "tzs" : "usd"
    setPricingForm({
      price_display_mode: mode,
      usd_to_tzs_rate: r,
      auto_convert_currency: auto,
      nightly_rate_usd: data.property.nightly_rate_usd,
      nightly_rate_tzs: resolveTzsAmount(
        data.property.nightly_rate_usd,
        data.property.nightly_rate_tzs,
        r,
        auto
      ),
      cleaning_fee_usd: data.property.cleaning_fee_usd,
      cleaning_fee_tzs: resolveTzsAmount(
        data.property.cleaning_fee_usd,
        data.property.cleaning_fee_tzs,
        r,
        auto
      ),
      min_nights: data.property.min_nights,
      direct_discount_pct: data.property.direct_discount_pct,
      weekly_discount_pct: data.property.weekly_discount_pct,
    })
  }, [
    data.property.price_display_mode,
    data.property.usd_to_tzs_rate,
    data.property.auto_convert_currency,
    data.property.nightly_rate_usd,
    data.property.nightly_rate_tzs,
    data.property.cleaning_fee_usd,
    data.property.cleaning_fee_tzs,
    data.property.min_nights,
    data.property.direct_discount_pct,
    data.property.weekly_discount_pct,
  ])

  const activeOfferPreview = useMemo(() => {
    const promoItems: PromotionItem[] = (data.promotions || []).map((p) => ({
      id: p.id,
      kind: p.kind,
      title: p.title,
      code: p.code,
      badgeText: p.badge_text,
      discountType: p.discount_type,
      discountValue: Number(p.discount_value),
      minNights: Number(p.min_nights || 1),
      startDate: p.start_date,
      endDate: p.end_date,
      maxUses: p.max_uses,
      usesCount: Number(p.uses_count || 0),
      isActive: p.is_active,
    }))
    return getBestAutomaticOffer(
      promoItems,
      Number(pricingForm.nightly_rate_usd),
      Number(pricingForm.nightly_rate_tzs),
      sanitizeExchangeRate(pricingForm.usd_to_tzs_rate),
      { forDisplayBanner: true }
    )
  }, [
    data.promotions,
    pricingForm.nightly_rate_usd,
    pricingForm.nightly_rate_tzs,
    pricingForm.usd_to_tzs_rate,
  ])

  const saveBasePricing = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingPrice(true)
    try {
      const safeRate = sanitizeExchangeRate(pricingForm.usd_to_tzs_rate)
      const finalNightlyTzs = pricingForm.auto_convert_currency
        ? usdToTzs(pricingForm.nightly_rate_usd, safeRate)
        : Math.round(Number(pricingForm.nightly_rate_tzs))
      const finalCleaningTzs = pricingForm.auto_convert_currency
        ? usdToTzs(pricingForm.cleaning_fee_usd, safeRate)
        : Math.round(Number(pricingForm.cleaning_fee_tzs))

      const res = await fetch("/api/admin/property", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: data.property.id,
          patch: {
            price_display_mode: pricingForm.price_display_mode,
            usd_to_tzs_rate: safeRate,
            auto_convert_currency: pricingForm.auto_convert_currency,
            nightly_rate_usd: Number(pricingForm.nightly_rate_usd),
            nightly_rate_tzs: finalNightlyTzs,
            cleaning_fee_usd: Number(pricingForm.cleaning_fee_usd),
            cleaning_fee_tzs: finalCleaningTzs,
            min_nights: Number(pricingForm.min_nights),
            direct_discount_pct: Number(pricingForm.direct_discount_pct),
            weekly_discount_pct: Number(pricingForm.weekly_discount_pct),
          },
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        notify(json.error || "We couldn't update your pricing right now. Please try again.", "err")
      } else {
        notify(
          `Pricing saved! Live website displays ${pricingForm.price_display_mode.toUpperCase()}.`
        )
        await onReload()
      }
    } finally {
      setSavingPrice(false)
    }
  }

  const viewDate = useMemo(() => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth() + monthOffset, 1)
  }, [monthOffset])

  const monthLabel = viewDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  })

  const calendarDays = useMemo(() => {
    const year = viewDate.getFullYear()
    const month = viewDate.getMonth()
    const firstWeekday = new Date(year, month, 1).getDay()
    const totalDays = new Date(year, month + 1, 0).getDate()
    const cells: { iso: string | null; day: number | null }[] = []
    for (let i = 0; i < firstWeekday; i++) cells.push({ iso: null, day: null })
    for (let day = 1; day <= totalDays; day++) {
      const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`
      cells.push({ iso, day })
    }
    return cells
  }, [viewDate])

  const addBlock = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await fetch("/api/admin/calendar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "block",
        property_id: data.property.id,
        ...blockForm,
      }),
    })
    const json = await res.json()
    if (!res.ok || !json.ok) {
      notify(json.error || "We couldn't block those dates right now.", "err")
    } else {
      notify("Dates blocked on live site & iCal feed.")
      await onReload()
    }
  }

  const addRateOverride = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await fetch("/api/admin/calendar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "rate_override",
        property_id: data.property.id,
        ...rateForm,
      }),
    })
    const json = await res.json()
    if (!res.ok || !json.ok) {
      notify(json.error || "We couldn't save that custom rate right now.", "err")
    } else {
      notify("Custom nightly rate saved & live in booking calculator.")
      await onReload()
    }
  }

  const removeItem = async (id: string, type: "block" | "rate_override") => {
    const res = await fetch(`/api/admin/calendar?id=${encodeURIComponent(id)}&type=${type}`, {
      method: "DELETE",
    })
    if (res.ok) {
      notify(type === "block" ? "Dates unblocked." : "Rate override removed.")
      await onReload()
    }
  }

  const saveIcalUrl = async () => {
    const res = await fetch("/api/admin/property", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: data.property.id,
        patch: { ical_import_url: icalUrl.trim() || null },
      }),
    })
    if (res.ok) {
      notify("Airbnb iCal sync URL saved.")
      await onReload()
    }
  }

  const exportFeedUrl =
    typeof window !== "undefined" ? `${window.location.origin}/api/ical` : "/api/ical"

  return (
    <div className="space-y-6 font-mono">
      {/* Base Nightly Rate, Currency Switch & Conversion Controls */}
      <form
        onSubmit={saveBasePricing}
        className="border border-[#171717] p-4 sm:p-5 bg-[#E5E6DF] space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#171717]/20 pb-3">
          <div>
            <p className="text-[9px] sm:text-[9.5px] uppercase tracking-[0.08em] text-[#171717]/55">
              DEFAULT LISTING PRICING &amp; CURRENCY
            </p>
            <h3 className="nr-h2 text-[17px] sm:text-[18px]">BASE NIGHTLY RATE &amp; FEES</h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* Simple Live Currency Switch */}
            <div
              role="group"
              aria-label="Website display currency"
              className="inline-flex border border-[#171717] bg-[#ECEDE7] text-[10px] uppercase"
            >
              <button
                type="button"
                onClick={() => setPricingForm({ ...pricingForm, price_display_mode: "usd" })}
                className={`px-3 py-1.5 cursor-pointer transition-colors ${
                  pricingForm.price_display_mode === "usd"
                    ? "bg-[#171717] text-[#ECEDE7] font-bold"
                    : "text-[#171717]/70 hover:text-[#171717]"
                }`}
              >
                Show USD ($)
              </button>
              <button
                type="button"
                onClick={() => setPricingForm({ ...pricingForm, price_display_mode: "tzs" })}
                className={`px-3 py-1.5 border-l border-[#171717] cursor-pointer transition-colors ${
                  pricingForm.price_display_mode === "tzs"
                    ? "bg-[#171717] text-[#ECEDE7] font-bold"
                    : "text-[#171717]/70 hover:text-[#171717]"
                }`}
              >
                Show TZS (TSh)
              </button>
            </div>

            <button
              type="submit"
              disabled={savingPrice}
              className="nr-pill nr-pill-dark !py-2 !px-4 !text-[10px] cursor-pointer disabled:opacity-45"
            >
              <span className="nr-pill-dot" />
              <span>{savingPrice ? "SAVING..." : "SAVE BASE PRICING"}</span>
            </button>
          </div>
        </div>

        {/* Auto-Convert vs Custom Input per Currency + Exchange Rate */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#ECEDE7] border border-[#171717]/25 px-3 py-2.5 text-[10.5px]">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={pricingForm.auto_convert_currency}
                onChange={(e) => {
                  const auto = e.target.checked
                  const r = sanitizeExchangeRate(pricingForm.usd_to_tzs_rate)
                  setPricingForm({
                    ...pricingForm,
                    auto_convert_currency: auto,
                    ...(auto
                      ? {
                          nightly_rate_tzs: usdToTzs(pricingForm.nightly_rate_usd, r),
                          cleaning_fee_tzs: usdToTzs(pricingForm.cleaning_fee_usd, r),
                        }
                      : {}),
                  })
                }}
                className="accent-[#171717]"
              />
              <span className="font-bold">
                Auto-Convert USD ↔ TZS
              </span>
            </label>
            <span className="text-[9.5px] uppercase px-2 py-0.5 border border-[#171717]/30">
              {pricingForm.auto_convert_currency
                ? "Auto Sync On"
                : "Custom Per Currency"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[9.5px] uppercase text-[#171717]/60">
              1 USD =
            </span>
            <input
              type="number"
              min={100}
              step={10}
              aria-label="USD to TZS exchange rate"
              value={pricingForm.usd_to_tzs_rate}
              onChange={(e) => {
                const nextRate = Number(e.target.value)
                setPricingForm((prev) => ({
                  ...prev,
                  usd_to_tzs_rate: nextRate,
                  ...(prev.auto_convert_currency && nextRate > 0
                    ? {
                        nightly_rate_tzs: usdToTzs(prev.nightly_rate_usd, nextRate),
                        cleaning_fee_tzs: usdToTzs(prev.cleaning_fee_usd, nextRate),
                      }
                    : {}),
                }))
              }}
              className="w-24 border-b border-[#171717] bg-transparent px-1 py-0.5 text-[11px] font-bold text-center focus:outline-none"
            />
            <span className="text-[9.5px] uppercase text-[#171717]/60">TZS</span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
          <div>
            <label className="block text-[9.5px] uppercase text-[#171717]/60">
              Base Nightly ($ USD)
            </label>
            <input
              type="number"
              min={1}
              required
              value={pricingForm.nightly_rate_usd}
              onChange={(e) => {
                const usd = Number(e.target.value)
                const r = sanitizeExchangeRate(pricingForm.usd_to_tzs_rate)
                setPricingForm({
                  ...pricingForm,
                  nightly_rate_usd: usd,
                  ...(pricingForm.auto_convert_currency
                    ? { nightly_rate_tzs: usdToTzs(usd, r) }
                    : {}),
                })
              }}
              className="nr-input font-bold"
            />
          </div>
          <div>
            <label className="block text-[9.5px] uppercase text-[#171717]/60">
              Base Nightly (TSh TZS) {pricingForm.auto_convert_currency ? "· Auto" : "· Custom"}
            </label>
            <input
              type="number"
              min={1000}
              step={1000}
              required
              value={pricingForm.nightly_rate_tzs}
              onChange={(e) => {
                const tzs = Number(e.target.value)
                const r = sanitizeExchangeRate(pricingForm.usd_to_tzs_rate)
                setPricingForm({
                  ...pricingForm,
                  nightly_rate_tzs: tzs,
                  ...(pricingForm.auto_convert_currency
                    ? { nightly_rate_usd: tzsToUsd(tzs, r) }
                    : {}),
                })
              }}
              className="nr-input font-bold"
            />
          </div>
          <div>
            <label className="block text-[9.5px] uppercase text-[#171717]/60">
              Cleaning Fee ($ USD)
            </label>
            <input
              type="number"
              min={0}
              required
              value={pricingForm.cleaning_fee_usd}
              onChange={(e) => {
                const usd = Number(e.target.value)
                const r = sanitizeExchangeRate(pricingForm.usd_to_tzs_rate)
                setPricingForm({
                  ...pricingForm,
                  cleaning_fee_usd: usd,
                  ...(pricingForm.auto_convert_currency
                    ? { cleaning_fee_tzs: usdToTzs(usd, r) }
                    : {}),
                })
              }}
              className="nr-input"
            />
          </div>
          <div>
            <label className="block text-[9.5px] uppercase text-[#171717]/60">
              Cleaning Fee (TSh TZS) {pricingForm.auto_convert_currency ? "· Auto" : "· Custom"}
            </label>
            <input
              type="number"
              min={0}
              step={500}
              required
              value={pricingForm.cleaning_fee_tzs}
              onChange={(e) => {
                const tzs = Number(e.target.value)
                const r = sanitizeExchangeRate(pricingForm.usd_to_tzs_rate)
                setPricingForm({
                  ...pricingForm,
                  cleaning_fee_tzs: tzs,
                  ...(pricingForm.auto_convert_currency
                    ? { cleaning_fee_usd: tzsToUsd(tzs, r) }
                    : {}),
                })
              }}
              className="nr-input"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 text-[11px]">
          <div>
            <label className="block text-[9.5px] uppercase text-[#171717]/60">
              Min Nights
            </label>
            <input
              type="number"
              min={1}
              required
              value={pricingForm.min_nights}
              onChange={(e) =>
                setPricingForm({ ...pricingForm, min_nights: Number(e.target.value) })
              }
              className="nr-input"
            />
          </div>
          <div>
            <label className="block text-[9.5px] uppercase text-[#171717]/60">
              Direct Savings (%)
            </label>
            <input
              type="number"
              min={0}
              max={50}
              required
              value={pricingForm.direct_discount_pct}
              onChange={(e) =>
                setPricingForm({ ...pricingForm, direct_discount_pct: Number(e.target.value) })
              }
              className="nr-input"
            />
          </div>
          <div>
            <label className="block text-[9.5px] uppercase text-[#171717]/60">
              7+ Night Disc. (%)
            </label>
            <input
              type="number"
              min={0}
              max={50}
              required
              value={pricingForm.weekly_discount_pct}
              onChange={(e) =>
                setPricingForm({ ...pricingForm, weekly_discount_pct: Number(e.target.value) })
              }
              className="nr-input"
            />
          </div>
        </div>

        {/* Live Website Preview Strip */}
        <div className="border-t border-[#171717]/20 pt-3 flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
          <span className="text-[#171717]/60 uppercase text-[9.5px]">
            Live Site Preview ({pricingForm.price_display_mode.toUpperCase()} only):
          </span>
          {activeOfferPreview ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="line-through text-[#171717]/45">
                {formatActivePrice(
                  pricingForm.nightly_rate_usd,
                  pricingForm.nightly_rate_tzs,
                  pricingForm.price_display_mode
                )}
              </span>
              <strong className="text-[12.5px]">
                {formatActivePrice(
                  activeOfferPreview.finalUsd,
                  activeOfferPreview.finalTzs,
                  pricingForm.price_display_mode
                )}/night
              </strong>
              <span className="px-1.5 py-0.5 bg-[#4C9A4A] text-[#ECEDE7] text-[9px] uppercase">
                {activeOfferPreview.badge}
              </span>
            </div>
          ) : (
            <strong className="text-[12.5px]">
              {formatActivePrice(
                pricingForm.nightly_rate_usd,
                pricingForm.nightly_rate_tzs,
                pricingForm.price_display_mode
              )}/night
            </strong>
          )}
        </div>
      </form>

      {/* Interactive Visual Month Grid */}
      <div className="border border-[#171717] p-3 sm:p-5 space-y-3 sm:space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <div>
            <p className="text-[9px] sm:text-[9.5px] uppercase tracking-[0.08em] text-[#171717]/55">
              LIVE AVAILABILITY &amp; DYNAMIC PRICING
            </p>
            <h3 className="nr-h2 text-[18px] sm:text-[20px] uppercase">{monthLabel}</h3>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[9.5px] sm:text-[10px]">
            <span className="inline-flex items-center gap-1 mr-1.5">
              <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 bg-[#171717]" /> Booked
            </span>
            <span className="inline-flex items-center gap-1 mr-1.5">
              <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 bg-[#767672]" /> Blocked
            </span>
            <span className="inline-flex items-center gap-1 mr-2">
              <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 border border-[#4C9A4A]" /> Rate
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setMonthOffset((m) => m - 1)}
                className="px-2 sm:px-2.5 py-1 border border-[#171717] hover:bg-[#171717] hover:text-[#ECEDE7] cursor-pointer"
              >
                ←
              </button>
              <button
                type="button"
                onClick={() => setMonthOffset(0)}
                className="px-2 sm:px-2.5 py-1 border border-[#171717] hover:bg-[#171717] hover:text-[#ECEDE7] cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setMonthOffset((m) => m + 1)}
                className="px-2 sm:px-2.5 py-1 border border-[#171717] hover:bg-[#171717] hover:text-[#ECEDE7] cursor-pointer"
              >
                →
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center text-[8.5px] sm:text-[9.5px] uppercase tracking-[0.06em] text-[#171717]/55">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <div key={d} className="py-1">
              {d.slice(0, 2)}<span className="hidden sm:inline">{d.slice(2)}</span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {calendarDays.map((cell, idx) => {
            if (!cell.iso) {
              return <div key={`empty-${idx}`} className="h-[46px] sm:h-[64px] bg-[#171717]/[0.03]" />
            }
            const block = data.blockedDates.find(
              (b) => cell.iso! >= b.start_date && cell.iso! < b.end_date
            )
            const override = data.rateOverrides.find(
              (r) => cell.iso! >= r.start_date && cell.iso! < r.end_date
            )
            const rateUsd = override ? override.nightly_rate_usd : data.property.nightly_rate_usd
            const rateTzs = override
              ? resolveTzsAmount(
                  override.nightly_rate_usd,
                  override.nightly_rate_tzs,
                  sanitizeExchangeRate(data.property.usd_to_tzs_rate),
                  data.property.auto_convert_currency !== false
                )
              : resolveTzsAmount(
                  data.property.nightly_rate_usd,
                  data.property.nightly_rate_tzs,
                  sanitizeExchangeRate(data.property.usd_to_tzs_rate),
                  data.property.auto_convert_currency !== false
                )
            const activeMode: PriceDisplayMode =
              data.property.price_display_mode === "tzs" ? "tzs" : "usd"

            const cellStyle = block
              ? block.reason === "booked"
                ? "bg-[#171717] text-[#ECEDE7] border-[#171717]"
                : "bg-[#767672] text-[#ECEDE7] border-[#767672]"
              : override
                ? "bg-[#ECEDE7] text-[#171717] border-[#4C9A4A]"
                : "bg-[#ECEDE7] text-[#171717] border-[#171717]/25"

            return (
              <div
                key={cell.iso}
                className={`h-[46px] sm:h-[64px] border p-1 sm:p-1.5 flex flex-col justify-between text-left overflow-hidden ${cellStyle}`}
              >
                <span className="text-[9.5px] sm:text-[11px] font-bold leading-none">{cell.day}</span>
                {block ? (
                  <span className="text-[7px] sm:text-[8.5px] uppercase truncate opacity-90">
                    {block.reason === "booked" ? "BKD" : block.label || block.reason}
                  </span>
                ) : (
                  <span className={`text-[8px] sm:text-[9.5px] truncate ${override ? "text-[#4C9A4A] font-bold" : "opacity-65"}`}>
                    {formatActivePrice(rateUsd, rateTzs, activeMode, { compactTzs: true })}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Block Dates + Custom Rate Override Forms */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="border border-[#171717] p-5 space-y-4">
          <h3 className="nr-h2 text-[16px]">BLOCK DATES (OWNER HOLD / MAINTENANCE)</h3>
          <form onSubmit={addBlock} className="grid grid-cols-2 gap-3 text-[11px]">
            <div>
              <label className="block text-[9.5px] uppercase text-[#171717]/55">Start Date</label>
              <input
                type="date"
                required
                value={blockForm.start_date}
                onChange={(e) => setBlockForm({ ...blockForm, start_date: e.target.value })}
                className="nr-input"
              />
            </div>
            <div>
              <label className="block text-[9.5px] uppercase text-[#171717]/55">End Date</label>
              <input
                type="date"
                required
                min={blockForm.start_date}
                value={blockForm.end_date}
                onChange={(e) => setBlockForm({ ...blockForm, end_date: e.target.value })}
                className="nr-input"
              />
            </div>
            <div>
              <label className="block text-[9.5px] uppercase text-[#171717]/55">Reason</label>
              <select
                value={blockForm.reason}
                onChange={(e) =>
                  setBlockForm({
                    ...blockForm,
                    reason: e.target.value as "owner" | "maintenance" | "airbnb_sync",
                  })
                }
                className="nr-input bg-[#ECEDE7]"
              >
                <option value="owner">Owner Stay</option>
                <option value="maintenance">Maintenance</option>
                <option value="airbnb_sync">Airbnb Hold</option>
              </select>
            </div>
            <div>
              <label className="block text-[9.5px] uppercase text-[#171717]/55">Label</label>
              <input
                value={blockForm.label}
                onChange={(e) => setBlockForm({ ...blockForm, label: e.target.value })}
                className="nr-input"
              />
            </div>
            <div className="col-span-2 pt-1">
              <button type="submit" className="nr-pill nr-pill-dark !py-2 !px-4 !text-[10px] cursor-pointer">
                <span className="nr-pill-dot" />
                <span>BLOCK DATE RANGE</span>
              </button>
            </div>
          </form>

          <div className="border-t border-[#171717]/20 pt-3 space-y-2">
            <span className="text-[9.5px] uppercase text-[#171717]/55 block">Active Blocks</span>
            {data.blockedDates.map((b) => (
              <div key={b.id} className="flex items-center justify-between gap-2 text-[11px] py-1 border-b border-[#171717]/10">
                <div>
                  <span className="font-bold">
                    {b.start_date} → {b.end_date}
                  </span>{" "}
                  <span className="text-[#171717]/65 uppercase text-[9.5px]">
                    ({b.reason}{b.label ? ` · ${b.label}` : ""})
                  </span>
                </div>
                {!b.booking_id ? (
                  <button
                    type="button"
                    onClick={() => removeItem(b.id, "block")}
                    className="text-[9.5px] uppercase text-[#D93829] hover:underline cursor-pointer"
                  >
                    Unblock
                  </button>
                ) : (
                  <span className="text-[9px] uppercase text-[#171717]/45">Via Booking</span>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="border border-[#171717] p-5 space-y-4">
          <h3 className="nr-h2 text-[16px]">CUSTOM NIGHTLY RATE OVERRIDES</h3>
          <form onSubmit={addRateOverride} className="grid grid-cols-2 gap-3 text-[11px]">
            <div>
              <label className="block text-[9.5px] uppercase text-[#171717]/55">Start Date</label>
              <input
                type="date"
                required
                value={rateForm.start_date}
                onChange={(e) => setRateForm({ ...rateForm, start_date: e.target.value })}
                className="nr-input"
              />
            </div>
            <div>
              <label className="block text-[9.5px] uppercase text-[#171717]/55">End Date</label>
              <input
                type="date"
                required
                min={rateForm.start_date}
                value={rateForm.end_date}
                onChange={(e) => setRateForm({ ...rateForm, end_date: e.target.value })}
                className="nr-input"
              />
            </div>
            <div>
              <label className="block text-[9.5px] uppercase text-[#171717]/55">Nightly Rate (USD)</label>
              <input
                type="number"
                min={1}
                required
                value={rateForm.nightly_rate_usd}
                onChange={(e) => {
                  const usd = Number(e.target.value)
                  const r = sanitizeExchangeRate(pricingForm.usd_to_tzs_rate)
                  setRateForm({
                    ...rateForm,
                    nightly_rate_usd: usd,
                    ...(pricingForm.auto_convert_currency
                      ? { nightly_rate_tzs: usdToTzs(usd, r) }
                      : {}),
                  })
                }}
                className="nr-input"
              />
            </div>
            <div>
              <label className="block text-[9.5px] uppercase text-[#171717]/55">
                Nightly Rate (TZS) {pricingForm.auto_convert_currency ? "· Auto" : "· Custom"}
              </label>
              <input
                type="number"
                min={1000}
                step={1000}
                required
                value={rateForm.nightly_rate_tzs}
                onChange={(e) => {
                  const tzs = Number(e.target.value)
                  const r = sanitizeExchangeRate(pricingForm.usd_to_tzs_rate)
                  setRateForm({
                    ...rateForm,
                    nightly_rate_tzs: tzs,
                    ...(pricingForm.auto_convert_currency
                      ? { nightly_rate_usd: tzsToUsd(tzs, r) }
                      : {}),
                  })
                }}
                className="nr-input"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-[9.5px] uppercase text-[#171717]/55">Label</label>
              <input
                required
                value={rateForm.label}
                onChange={(e) => setRateForm({ ...rateForm, label: e.target.value })}
                className="nr-input"
              />
            </div>
            <div className="col-span-2 pt-1">
              <button type="submit" className="nr-pill nr-pill-dark !py-2 !px-4 !text-[10px] cursor-pointer">
                <span className="nr-pill-dot" />
                <span>ADD RATE OVERRIDE</span>
              </button>
            </div>
          </form>

          <div className="border-t border-[#171717]/20 pt-3 space-y-2">
            <span className="text-[9.5px] uppercase text-[#171717]/55 block">Active Overrides</span>
            {data.rateOverrides.map((ro) => {
              const r = sanitizeExchangeRate(data.property.usd_to_tzs_rate)
              const tzs = resolveTzsAmount(
                ro.nightly_rate_usd,
                ro.nightly_rate_tzs,
                r,
                data.property.auto_convert_currency !== false
              )
              return (
                <div key={ro.id} className="flex items-center justify-between gap-2 text-[11px] py-1 border-b border-[#171717]/10">
                  <div>
                    <span className="font-bold text-[#4C9A4A]">
                      {formatUsd(ro.nightly_rate_usd)} / {formatTzs(tzs)}
                    </span>{" "}
                    ·{" "}
                    <span>
                      {ro.start_date} → {ro.end_date}
                    </span>{" "}
                    <span className="text-[#171717]/60">({ro.label})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(ro.id, "rate_override")}
                    className="text-[9.5px] uppercase text-[#D93829] hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* iCal Sync Box */}
      <div className="border border-[#171717] p-5 grid grid-cols-1 lg:grid-cols-2 gap-5 text-[11px]">
        <div className="space-y-2">
          <h3 className="nr-h2 text-[15px]">EXPORT ICAL FEED TO AIRBNB / BOOKING.COM</h3>
          <p className="text-[#171717]/70">
            Paste this live iCalendar URL into Airbnb → Pricing &amp; Availability → Connect Calendars to prevent double-bookings.
          </p>
          <div className="flex items-center gap-2">
            <input readOnly value={exportFeedUrl} className="nr-input text-[11px]" />
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(exportFeedUrl)
                notify("iCal feed URL copied!")
              }}
              className="px-3 py-1.5 border border-[#171717] uppercase text-[10px] hover:bg-[#171717] hover:text-[#ECEDE7] shrink-0 cursor-pointer"
            >
              Copy
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="nr-h2 text-[15px]">AIRBNB EXTERNAL ICAL URL (REFERENCE)</h3>
          <p className="text-[#171717]/70">
            Store your Airbnb export `.ics` link here for one-click calendar management.
          </p>
          <div className="flex items-center gap-2">
            <input
              value={icalUrl}
              onChange={(e) => setIcalUrl(e.target.value)}
              placeholder="https://www.airbnb.com/calendar/ical/..."
              className="nr-input text-[11px]"
            />
            <button
              type="button"
              onClick={saveIcalUrl}
              className="px-3 py-1.5 border border-[#171717] uppercase text-[10px] hover:bg-[#171717] hover:text-[#ECEDE7] shrink-0 cursor-pointer"
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

/* =============================================================================
   5. REVIEWS & RATING BREAKDOWN PANEL
   ============================================================================= */
export function ReviewsPanel({
  data,
  onReload,
  notify,
}: {
  data: AdminPayload
  onReload: () => Promise<void>
  notify: NotifyFn
}) {
  const [rating, setRating] = useState(Number(data.property.rating))
  const [reviewCount, setReviewCount] = useState(Number(data.property.review_count))
  const [breakdown, setBreakdown] = useState(data.property.rating_breakdown || [])

  const [newRev, setNewRev] = useState({
    guest_name: "",
    guest_origin: "",
    stay_month: "December 2026",
    rating: 5.0,
    quote: "",
    is_published: true,
  })

  const saveSummary = async () => {
    const res = await fetch("/api/admin/property", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: data.property.id,
        patch: {
          rating: Number(rating),
          review_count: Number(reviewCount),
          rating_breakdown: breakdown,
        },
      }),
    })
    if (res.ok) {
      notify("Overall rating and category scores updated.")
      await onReload()
    } else {
      notify("We couldn't save your rating scores right now.", "err")
    }
  }

  const addReview = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await fetch("/api/admin/collections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        table: "reviews",
        record: { ...newRev, property_id: data.property.id },
      }),
    })
    const json = await res.json()
    if (!res.ok || !json.ok) {
      notify(json.error || "We couldn't publish that review right now.", "err")
    } else {
      notify("Guest review added & published.")
      setNewRev({
        guest_name: "",
        guest_origin: "",
        stay_month: "December 2026",
        rating: 5.0,
        quote: "",
        is_published: true,
      })
      await onReload()
    }
  }

  const togglePublish = async (rev: ReviewRow) => {
    const res = await fetch("/api/admin/collections", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        table: "reviews",
        id: rev.id,
        patch: { is_published: !rev.is_published },
      }),
    })
    if (res.ok) {
      notify(rev.is_published ? "Review hidden from website." : "Review published.")
      await onReload()
    }
  }

  const deleteReview = async (id: string) => {
    if (!confirm("Delete this review?")) return
    const res = await fetch(`/api/admin/collections?table=reviews&id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    })
    if (res.ok) {
      notify("Review deleted.")
      await onReload()
    }
  }

  return (
    <div className="space-y-6 font-mono">
      {/* Overall Rating & 6 Category Scores */}
      <div className="border border-[#171717] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="nr-h2 text-[16px]">RATING HEADER &amp; CATEGORY SCORES</h3>
          {canManageCms(data.role) ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  const cur = data.property.published_sections?.reviews !== false
                  const nextSections = {
                    overview: true,
                    host: true,
                    spaces: true,
                    amenities: true,
                    gallery: true,
                    location: true,
                    nearby: true,
                    rates: true,
                    ...(data.property.published_sections || {}),
                    reviews: !cur,
                  }
                  const res = await fetch("/api/admin/property", {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      id: data.property.id,
                      patch: { published_sections: nextSections },
                    }),
                  })
                  if (res.ok) {
                    notify(cur ? "Reviews tab hidden from website." : "Reviews tab published on website.")
                    await onReload()
                  }
                }}
                className={`px-3 py-1.5 text-[10px] uppercase tracking-[0.06em] border cursor-pointer ${
                  data.property.published_sections?.reviews !== false
                    ? "bg-[#4C9A4A] text-[#ECEDE7] border-[#4C9A4A]"
                    : "border-[#171717]/40 text-[#171717]/65"
                }`}
              >
                {data.property.published_sections?.reviews !== false
                  ? "● Reviews Tab Published"
                  : "○ Reviews Tab Hidden"}
              </button>
              <button
                type="button"
                onClick={saveSummary}
                className="nr-pill nr-pill-dark !py-2 !px-4 !text-[10px] cursor-pointer"
              >
                <span className="nr-pill-dot" />
                <span>SAVE RATING SCORES</span>
              </button>
            </div>
          ) : (
            <span className="text-[9.5px] uppercase text-[#171717]/50">
              Read-only for {data.role} role
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 text-[11px]">
          <div>
            <label className="block text-[9.5px] uppercase text-[#171717]/55">Overall ★</label>
            <input
              type="number"
              step="0.01"
              min={1}
              max={5}
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
              className="nr-input"
            />
          </div>
          <div>
            <label className="block text-[9.5px] uppercase text-[#171717]/55">Stay Count</label>
            <input
              type="number"
              min={0}
              value={reviewCount}
              onChange={(e) => setReviewCount(Number(e.target.value))}
              className="nr-input"
            />
          </div>
          {breakdown.map((item, idx) => (
            <div key={item.label}>
              <label className="block text-[9.5px] uppercase text-[#171717]/55 truncate">
                {item.label}
              </label>
              <input
                type="number"
                step="0.1"
                min={1}
                max={5}
                value={item.score}
                onChange={(e) => {
                  const next = [...breakdown]
                  next[idx] = { ...next[idx], score: Number(e.target.value) }
                  setBreakdown(next)
                }}
                className="nr-input"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Add New Review */}
      <form onSubmit={addReview} className="border border-[#171717] p-5 space-y-4 bg-[#E5E6DF]">
        <h3 className="nr-h2 text-[16px]">ADD VERIFIED GUEST REVIEW</h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-[11px]">
          <input
            required
            placeholder="Guest Name (e.g. Amina & Joe)"
            value={newRev.guest_name}
            onChange={(e) => setNewRev({ ...newRev, guest_name: e.target.value })}
            className="nr-input"
          />
          <input
            required
            placeholder="Origin (e.g. Zanzibar, TZ)"
            value={newRev.guest_origin}
            onChange={(e) => setNewRev({ ...newRev, guest_origin: e.target.value })}
            className="nr-input"
          />
          <input
            required
            placeholder="Stay Month (e.g. December 2026)"
            value={newRev.stay_month}
            onChange={(e) => setNewRev({ ...newRev, stay_month: e.target.value })}
            className="nr-input"
          />
          <input
            type="number"
            step="0.1"
            min={1}
            max={5}
            required
            value={newRev.rating}
            onChange={(e) => setNewRev({ ...newRev, rating: Number(e.target.value) })}
            className="nr-input"
          />
          <textarea
            required
            rows={2}
            placeholder="Guest review quote..."
            value={newRev.quote}
            onChange={(e) => setNewRev({ ...newRev, quote: e.target.value })}
            className="nr-input sm:col-span-4 resize-none"
          />
        </div>
        <button type="submit" className="nr-pill nr-pill-dark !py-2 !px-4 !text-[10px] cursor-pointer">
          <span className="nr-pill-dot" />
          <span>PUBLISH REVIEW</span>
        </button>
      </form>

      {/* Existing Reviews */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {data.reviews.map((rev) => (
          <div key={rev.id} className="border border-[#171717] p-4 flex flex-col justify-between gap-3 text-[11.5px]">
            <p className="leading-relaxed text-[#171717]/85">&ldquo;{rev.quote}&rdquo;</p>
            <div className="border-t border-[#171717]/15 pt-3 flex items-center justify-between gap-2">
              <div>
                <p className="font-bold">
                  {rev.guest_name} · ★ {Number(rev.rating).toFixed(1)}
                </p>
                <p className="text-[10px] text-[#171717]/60">
                  {rev.guest_origin} · {rev.stay_month}
                </p>
              </div>
              <div className="flex items-center gap-2 text-[9.5px]">
                <button
                  type="button"
                  onClick={() => togglePublish(rev)}
                  className={`px-2 py-1 border uppercase cursor-pointer ${
                    rev.is_published
                      ? "bg-[#4C9A4A] text-[#ECEDE7] border-[#4C9A4A]"
                      : "border-[#171717]/40 text-[#171717]/60"
                  }`}
                >
                  {rev.is_published ? "Published" : "Hidden"}
                </button>
                <button
                  type="button"
                  onClick={() => deleteReview(rev.id)}
                  className="px-2 py-1 border border-[#D93829]/60 text-[#D93829] uppercase hover:bg-[#D93829] hover:text-[#ECEDE7] cursor-pointer"
                >
                  Del
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
