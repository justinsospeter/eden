"use client"

import React, { useEffect, useMemo, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import type { EdenProperty } from "@/lib/data/property"

function addDays(base: Date, days: number): string {
  const d = new Date(base)
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

function datesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart < bEnd && aEnd > bStart
}

function findNextOpenRange(property: EdenProperty, base: Date): { start: string; end: string } {
  const stayNights = Math.max(property.minNights, 4)
  for (let offset = 3; offset <= 90; offset++) {
    const start = addDays(base, offset)
    const end = addDays(base, offset + stayNights)
    const hasConflict = property.blockedDates.some((b) =>
      datesOverlap(start, end, b.startDate, b.endDate)
    )
    if (!hasConflict) return { start, end }
  }
  return { start: addDays(base, 14), end: addDays(base, 14 + stayNights) }
}

export function BookingDrawer({
  isOpen,
  onClose,
  property,
}: {
  isOpen: boolean
  onClose: () => void
  property: EdenProperty
}) {
  const today = useMemo(() => new Date(), [])
  const initialRange = useMemo(() => findNextOpenRange(property, today), [property, today])

  const [checkIn, setCheckIn] = useState(initialRange.start)
  const [checkOut, setCheckOut] = useState(initialRange.end)
  const [guests, setGuests] = useState(2)
  const [guestName, setGuestName] = useState("")
  const [guestEmail, setGuestEmail] = useState("")
  const [guestPhone, setGuestPhone] = useState("")
  const [message, setMessage] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submittedRef, setSubmittedRef] = useState<{
    id: string
    persisted: boolean
  } | null>(null)

  useEffect(() => {
    if (!isOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [isOpen, onClose])

  const nights = useMemo(() => {
    const start = new Date(checkIn).getTime()
    const end = new Date(checkOut).getTime()
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
      return 0
    }
    return Math.round((end - start) / (1000 * 60 * 60 * 24))
  }, [checkIn, checkOut])

  const overlappingBlock = useMemo(() => {
    if (!checkIn || !checkOut || checkOut <= checkIn) return null
    return (
      property.blockedDates.find((b) =>
        datesOverlap(checkIn, checkOut, b.startDate, b.endDate)
      ) || null
    )
  }, [checkIn, checkOut, property.blockedDates])

  const upcomingBlocks = useMemo(() => {
    const todayIso = today.toISOString().slice(0, 10)
    return property.blockedDates.filter((b) => b.endDate >= todayIso).slice(0, 4)
  }, [property.blockedDates, today])

  const pricing = useMemo(() => {
    const validNights = Math.max(nights, property.minNights)

    // Compute per-night accommodation honoring custom rate overrides
    let accommodation = 0
    let usedOverride = false
    if (nights > 0 && checkIn) {
      const startDate = new Date(`${checkIn}T00:00:00Z`)
      for (let i = 0; i < validNights; i++) {
        const d = new Date(startDate)
        d.setUTCDate(d.getUTCDate() + i)
        const iso = d.toISOString().slice(0, 10)
        const override = property.rateOverrides.find(
          (r) => iso >= r.startDate && iso < r.endDate
        )
        if (override) {
          accommodation += override.nightlyRateUsd
          usedOverride = true
        } else {
          accommodation += property.nightlyRateUsd
        }
      }
    } else {
      accommodation = validNights * property.nightlyRateUsd
    }

    const avgNightly = Math.round(accommodation / validNights)
    const weeklyDiscount =
      validNights >= 7 && property.weeklyDiscountPct > 0
        ? Math.round(accommodation * (property.weeklyDiscountPct / 100))
        : 0
    const directTotal = accommodation - weeklyDiscount + property.cleaningFeeUsd
    const estimatedAirbnbFee = Math.round(
      (accommodation - weeklyDiscount + property.cleaningFeeUsd) *
        (property.directDiscountPct / 100)
    )
    return {
      validNights,
      avgNightly,
      usedOverride,
      accommodation,
      weeklyDiscount,
      directTotal,
      estimatedAirbnbFee,
    }
  }, [nights, checkIn, property])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (nights < property.minNights) {
      setError(`Minimum stay is ${property.minNights} nights. Please adjust your check-out date.`)
      return
    }
    if (overlappingBlock) {
      setError(
        `Selected dates overlap an unavailable window (${overlappingBlock.startDate} to ${overlappingBlock.endDate}). Please choose open dates.`
      )
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertySlug: property.slug,
          propertyId: property.id,
          guestName: guestName.trim(),
          guestEmail: guestEmail.trim(),
          guestPhone: guestPhone.trim() || undefined,
          checkIn,
          checkOut,
          guests,
          estimatedTotalUsd: pricing.directTotal,
          message: message.trim() || undefined,
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        setError(json.error || "We couldn't submit your request. Please check your details and try again.")
        return
      }
      setSubmittedRef({
        id: json.reference || "EDEN-INQ",
        persisted: Boolean(json.persistedToSupabase),
      })
    } catch {
      setError("We couldn't reach the server right now. Please check your internet connection or message us on WhatsApp.")
    } finally {
      setSubmitting(false)
    }
  }

  const whatsappText = encodeURIComponent(
    `Hi ${property.host.name}, I'm interested in booking ${property.name} (${checkIn} to ${checkOut}, ${guests} guests).`
  )

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="eden-booking-drawer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[120] flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Direct booking inquiry"
        >
          <div
            className="fixed inset-0 bg-[#171717]/48 backdrop-blur-[2px]"
            onClick={onClose}
          />

          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-[460px] h-full bg-[#ECEDE7] text-[#171717] border-l border-[#171717] flex flex-col font-mono"
          >
            {/* Header */}
            <div className="px-6 md:px-8 pt-6 pb-5 border-b border-[#171717] flex items-start justify-between gap-4 shrink-0">
              <div>
                <p className="text-[10px] uppercase tracking-[0.08em] text-[#171717]/50 mb-1">
                  Book Direct · Zero Platform Fees
                </p>
                <h2 className="nr-h2 text-[22px] md:text-[26px]">
                  REQUEST DATES
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close booking drawer"
                className="w-8 h-8 flex items-center justify-center text-[20px] leading-none text-[#171717] hover:opacity-55 cursor-pointer"
              >
                ×
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 md:px-8 py-6">
              {submittedRef ? (
                <div className="py-10 space-y-6">
                  <div className="border border-[#171717] p-5 space-y-3">
                    <span className="inline-block px-2 py-0.5 bg-[#4C9A4A] text-[#ECEDE7] text-[10px] uppercase tracking-[0.08em]">
                      Inquiry Received · {submittedRef.id}
                    </span>
                    <h3 className="nr-h2 text-[20px]">
                      THANK YOU, {guestName.toUpperCase() || "GUEST"}
                    </h3>
                    <p className="text-[12px] leading-[1.65] text-[#171717]/80">
                      {property.host.name} responds personally{" "}
                      {property.host.responseTime.toLowerCase()} with confirmed
                      availability and a secure direct payment link for{" "}
                      <strong>
                        {checkIn} → {checkOut}
                      </strong>{" "}
                      ({nights} nights, {guests} guests).
                    </p>
                  </div>

                  <div className="flex flex-col gap-3">
                    <a
                      href={`https://wa.me/${property.whatsappNumber}?text=${whatsappText}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="nr-pill nr-pill-dark w-full justify-center"
                    >
                      <span aria-hidden className="nr-pill-dot" />
                      <span>FAST-TRACK ON WHATSAPP ↗</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setSubmittedRef(null)
                        onClose()
                      }}
                      className="nr-pill nr-pill-outline w-full justify-center cursor-pointer"
                    >
                      <span>RETURN TO {property.name}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  {/* Dates & Guests */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] uppercase tracking-[0.06em] text-[#171717]/55 mb-1">
                        Check-in
                      </label>
                      <input
                        type="date"
                        required
                        min={addDays(today, 1)}
                        value={checkIn}
                        onChange={(e) => setCheckIn(e.target.value)}
                        className="nr-input"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase tracking-[0.06em] text-[#171717]/55 mb-1">
                        Check-out
                      </label>
                      <input
                        type="date"
                        required
                        min={checkIn}
                        value={checkOut}
                        onChange={(e) => setCheckOut(e.target.value)}
                        className="nr-input"
                      />
                    </div>
                  </div>

                  {/* Live Availability Warning / Upcoming Booked Windows */}
                  {overlappingBlock ? (
                    <div className="border border-[#D93829] bg-[#D93829]/8 px-3 py-2 text-[11px] text-[#D93829]">
                      Dates unavailable ({overlappingBlock.startDate} → {overlappingBlock.endDate}). Please pick open dates.
                    </div>
                  ) : upcomingBlocks.length > 0 ? (
                    <div className="text-[10px] text-[#171717]/60 space-y-1">
                      <span className="uppercase tracking-[0.06em] block">
                        Upcoming Reserved / Blocked Windows:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {upcomingBlocks.map((b) => (
                          <span
                            key={b.id}
                            className="px-2 py-0.5 border border-[#171717]/25 text-[9.5px]"
                          >
                            {b.startDate.slice(5)} → {b.endDate.slice(5)}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.06em] text-[#171717]/55 mb-1">
                      Guests (Max {property.maxGuests})
                    </label>
                    <select
                      value={guests}
                      onChange={(e) => setGuests(Number(e.target.value))}
                      className="nr-input bg-[#ECEDE7]"
                    >
                      {Array.from({ length: property.maxGuests }, (_, i) => i + 1).map(
                        (n) => (
                          <option key={n} value={n}>
                            {n} {n === 1 ? "Guest" : "Guests"}
                          </option>
                        )
                      )}
                    </select>
                  </div>

                  {/* Live Rate Breakdown */}
                  <div className="border-t border-b border-[#171717] py-4 space-y-2.5 text-[12px]">
                    <div className="flex items-center justify-between">
                      <span className="text-[#171717]/75">
                        ${pricing.avgNightly} × {pricing.validNights} nights
                        {pricing.usedOverride ? " (seasonal)" : ""}
                      </span>
                      <span>${pricing.accommodation}</span>
                    </div>
                    {pricing.weeklyDiscount > 0 && (
                      <div className="flex items-center justify-between text-[#4C9A4A]">
                        <span>Extended stay savings ({property.weeklyDiscountPct}%)</span>
                        <span>−${pricing.weeklyDiscount}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between">
                      <span className="text-[#171717]/75">Preparation &amp; linen fee</span>
                      <span>${property.cleaningFeeUsd}</span>
                    </div>
                    <div className="flex items-center justify-between pt-2.5 border-t border-[#171717]/20 font-bold text-[13.5px]">
                      <span>Estimated Direct Total</span>
                      <span>${pricing.directTotal} USD</span>
                    </div>
                    <p className="text-[10.5px] text-[#4C9A4A] pt-1">
                      Saves approx. ${pricing.estimatedAirbnbFee} USD vs. Airbnb guest fees
                      {property.freeTransferMinNights > 0 &&
                      pricing.validNights >= property.freeTransferMinNights
                        ? " · Includes complimentary airport transfer"
                        : ""}
                    </p>
                  </div>

                  {/* Guest Contact Info */}
                  <div className="space-y-4">
                    <div>
                      <label className="block text-[10px] uppercase tracking-[0.06em] text-[#171717]/55 mb-1">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Amina Hassan"
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        className="nr-input"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase tracking-[0.06em] text-[#171717]/55 mb-1">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        placeholder="amina@example.com"
                        value={guestEmail}
                        onChange={(e) => setGuestEmail(e.target.value)}
                        className="nr-input"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase tracking-[0.06em] text-[#171717]/55 mb-1">
                        Phone / WhatsApp (Optional)
                      </label>
                      <input
                        type="tel"
                        placeholder="+255 7XX XXX XXX"
                        value={guestPhone}
                        onChange={(e) => setGuestPhone(e.target.value)}
                        className="nr-input"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase tracking-[0.06em] text-[#171717]/55 mb-1">
                        Trip Notes / Special Requests
                      </label>
                      <textarea
                        rows={2}
                        placeholder="Flight arrival time, crib request, private chef dinner..."
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        className="nr-input resize-none"
                      />
                    </div>
                  </div>

                  {error && (
                    <p
                      role="alert"
                      className="text-[11.5px] text-[#D93829] border-l-2 border-[#D93829] pl-3 py-1"
                    >
                      {error}
                    </p>
                  )}

                  <div className="space-y-3 pt-1">
                    <button
                      type="submit"
                      disabled={submitting || Boolean(overlappingBlock)}
                      className="nr-pill nr-pill-dark w-full justify-center cursor-pointer disabled:opacity-45"
                    >
                      <span aria-hidden className="nr-pill-dot" />
                      <span>
                        {submitting ? "SENDING REQUEST..." : "SEND DIRECT INQUIRY"}
                      </span>
                    </button>

                    <div className="grid grid-cols-2 gap-2.5">
                      <a
                        href={property.airbnbUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="nr-pill nr-pill-outline !px-3 justify-center !text-[10px]"
                      >
                        <span>BOOK ON AIRBNB ↗</span>
                      </a>
                      <a
                        href={`https://wa.me/${property.whatsappNumber}?text=${whatsappText}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="nr-pill nr-pill-outline !px-3 justify-center !text-[10px]"
                      >
                        <span>WHATSAPP HOST ↗</span>
                      </a>
                    </div>
                  </div>
                </form>
              )}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
