"use client"

import React, { useMemo, useState } from "react"
import type { AdminPayload, PromotionRow } from "./types"
import {
  computePromotionDiscount,
  formatActivePrice,
  formatTzs,
  formatUsd,
  getBestAutomaticOffer,
  getPromotionBadge,
  resolveTzsAmount,
  sanitizeExchangeRate,
  tzsToUsd,
  usdToTzs,
  type PriceDisplayMode,
  type PromotionDiscountType,
  type PromotionItem,
} from "@/lib/pricing/currency"

type NotifyFn = (msg: string, tone?: "ok" | "err") => void

function toPromotionItem(row: PromotionRow): PromotionItem {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    code: row.code,
    badgeText: row.badge_text,
    discountType: row.discount_type,
    discountValue: Number(row.discount_value),
    minNights: Number(row.min_nights || 1),
    startDate: row.start_date,
    endDate: row.end_date,
    maxUses: row.max_uses,
    usesCount: Number(row.uses_count || 0),
    isActive: row.is_active,
  }
}

export function PromotionsPanel({
  data,
  onReload,
  notify,
}: {
  data: AdminPayload
  onReload: () => Promise<void>
  notify: NotifyFn
}) {
  const rate = sanitizeExchangeRate(data.property.usd_to_tzs_rate)
  const displayMode: PriceDisplayMode =
    data.property.price_display_mode === "tzs" ? "tzs" : "usd"
  const autoConvert =
    data.property.auto_convert_currency != null
      ? Boolean(data.property.auto_convert_currency)
      : true
  const baseUsd = Number(data.property.nightly_rate_usd)
  const baseTzs = resolveTzsAmount(
    baseUsd,
    data.property.nightly_rate_tzs,
    rate,
    autoConvert
  )

  const [editingId, setEditingId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [busyRowId, setBusyRowId] = useState<string | null>(null)

  const [form, setForm] = useState({
    kind: "offer" as "offer" | "promo_code",
    title: "",
    code: "",
    badge_text: "",
    discount_type: "percentage" as PromotionDiscountType,
    discount_value: 15,
    min_nights: 1,
    start_date: "",
    end_date: "",
    max_uses: "",
    is_active: true,
  })

  const resetForm = () => {
    setEditingId(null)
    setForm({
      kind: "offer",
      title: "",
      code: "",
      badge_text: "",
      discount_type: "percentage",
      discount_value: 15,
      min_nights: 1,
      start_date: "",
      end_date: "",
      max_uses: "",
      is_active: true,
    })
  }

  const startEdit = (row: PromotionRow) => {
    setEditingId(row.id)
    setForm({
      kind: row.kind,
      title: row.title,
      code: row.code || "",
      badge_text: row.badge_text || "",
      discount_type: row.discount_type,
      discount_value: Number(row.discount_value),
      min_nights: Number(row.min_nights || 1),
      start_date: row.start_date || "",
      end_date: row.end_date || "",
      max_uses: row.max_uses != null ? String(row.max_uses) : "",
      is_active: row.is_active,
    })
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const payload = {
        kind: form.kind,
        title: form.title.trim(),
        code: form.kind === "promo_code" ? form.code.trim().toUpperCase() : null,
        badge_text: form.badge_text.trim() || null,
        discount_type: form.discount_type,
        discount_value: Number(form.discount_value),
        min_nights: Number(form.min_nights || 1),
        start_date: form.start_date || null,
        end_date: form.end_date || null,
        max_uses: form.max_uses.trim() ? Number(form.max_uses) : null,
        is_active: form.is_active,
      }

      const res = await fetch("/api/admin/promotions", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editingId
            ? { id: editingId, patch: payload }
            : { property_id: data.property.id, ...payload }
        ),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        notify(json.error || "We couldn't save that promotion right now.", "err")
      } else {
        notify(
          editingId
            ? "Offer / promo code updated on your live site."
            : form.kind === "offer"
              ? "Automatic offer created and live on your website!"
              : `Promo code ${payload.code} created and ready for guests!`
        )
        resetForm()
        await onReload()
      }
    } finally {
      setBusy(false)
    }
  }

  const toggleActive = async (row: PromotionRow) => {
    setBusyRowId(row.id)
    try {
      const res = await fetch("/api/admin/promotions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: row.id, patch: { is_active: !row.is_active } }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        notify(json.error || "We couldn't update that promotion.", "err")
      } else {
        notify(
          !row.is_active
            ? `"${row.title}" is now active on the live site.`
            : `"${row.title}" paused.`
        )
        await onReload()
      }
    } finally {
      setBusyRowId(null)
    }
  }

  const removePromo = async (row: PromotionRow) => {
    if (!confirm(`Delete "${row.title}" permanently?`)) return
    setBusyRowId(row.id)
    try {
      const res = await fetch(
        `/api/admin/promotions?id=${encodeURIComponent(row.id)}`,
        { method: "DELETE" }
      )
      const json = await res.json()
      if (!res.ok || !json.ok) {
        notify(json.error || "We couldn't remove that promotion.", "err")
      } else {
        if (editingId === row.id) resetForm()
        notify("Promotion deleted.")
        await onReload()
      }
    } finally {
      setBusyRowId(null)
    }
  }

  const offers = useMemo(
    () => data.promotions.filter((p) => p.kind === "offer"),
    [data.promotions]
  )
  const promoCodes = useMemo(
    () => data.promotions.filter((p) => p.kind === "promo_code"),
    [data.promotions]
  )

  const activeOffer = useMemo(
    () =>
      getBestAutomaticOffer(
        data.promotions.map(toPromotionItem),
        baseUsd,
        baseTzs,
        rate,
        { forDisplayBanner: true }
      ),
    [data.promotions, baseUsd, baseTzs, rate]
  )

  const previewDiscountHint = useMemo(() => {
    const val = Number(form.discount_value || 0)
    if (val <= 0) return ""
    if (form.discount_type === "percentage") {
      const savedUsd = Math.round(baseUsd * (val / 100))
      const savedTzs = Math.round(baseTzs * (val / 100))
      return `Saves ${formatUsd(savedUsd)} (${formatTzs(savedTzs)}) per night on base rate`
    }
    if (form.discount_type === "fixed_usd") {
      return `≈ ${formatTzs(usdToTzs(val, rate))} at current rate (1 USD = ${rate.toLocaleString()} TZS)`
    }
    return `≈ ${formatUsd(tzsToUsd(val, rate))} at current rate (1 USD = ${rate.toLocaleString()} TZS)`
  }, [form.discount_type, form.discount_value, baseUsd, baseTzs, rate])

  return (
    <div className="space-y-6 font-mono">
      {/* Live Website Discount Preview */}
      <div className="border border-[#171717] p-4 sm:p-5 bg-[#E5E6DF] flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[9.5px] uppercase tracking-[0.08em] text-[#171717]/55">
            LIVE WEBSITE PRICE DISPLAY ({displayMode.toUpperCase()})
          </p>
          {activeOffer ? (
            <div className="flex flex-wrap items-baseline gap-2.5">
              <span className="text-[14px] text-[#171717]/45 line-through">
                {formatActivePrice(baseUsd, baseTzs, displayMode)}
              </span>
              <span className="font-display text-[24px] leading-none text-[#171717]">
                {formatActivePrice(activeOffer.finalUsd, activeOffer.finalTzs, displayMode)}/night
              </span>
              <span className="px-2 py-0.5 bg-[#4C9A4A] text-[#ECEDE7] text-[9.5px] uppercase tracking-[0.06em]">
                {activeOffer.badge} · {activeOffer.offer.title}
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-baseline gap-2.5">
              <span className="font-display text-[24px] leading-none">
                {formatActivePrice(baseUsd, baseTzs, displayMode)}/night
              </span>
              <span className="text-[10.5px] text-[#171717]/60">
                No automatic site-wide offer active right now.
              </span>
            </div>
          )}
        </div>

        <div className="text-[10px] text-[#171717]/65 space-y-0.5">
          <p>
            <strong>{offers.filter((o) => o.is_active).length}</strong> active automatic offer(s)
          </p>
          <p>
            <strong>{promoCodes.filter((p) => p.is_active).length}</strong> active promo code(s)
          </p>
        </div>
      </div>

      {/* Create / Edit Offer or Promo Code Form */}
      <form
        onSubmit={handleSubmit}
        className="border border-[#171717] p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#171717]/20 pb-3">
          <div>
            <p className="text-[9.5px] uppercase tracking-[0.08em] text-[#171717]/55">
              {editingId ? "EDIT PROMOTION" : "NEW OFFER OR PROMO CODE"}
            </p>
            <h3 className="nr-h2 text-[17px] sm:text-[18px]">
              {editingId ? `UPDATING: ${form.title || "PROMOTION"}` : "CREATE OFFER OR PROMO CODE"}
            </h3>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-3 py-1 border border-[#171717]/40 text-[9.5px] uppercase hover:border-[#171717] cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
        </div>

        {/* Type Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
          <button
            type="button"
            onClick={() => setForm({ ...form, kind: "offer", code: "" })}
            className={`p-3 border text-left transition-colors cursor-pointer ${
              form.kind === "offer"
                ? "bg-[#171717] text-[#ECEDE7] border-[#171717]"
                : "border-[#171717]/35 hover:border-[#171717]"
            }`}
          >
            <p className="font-bold uppercase tracking-[0.05em]">Automatic Offer</p>
            <p className="text-[10px] opacity-75 mt-0.5">
              Applies automatically &amp; displays strikethrough discount on live prices.
            </p>
          </button>
          <button
            type="button"
            onClick={() => setForm({ ...form, kind: "promo_code" })}
            className={`p-3 border text-left transition-colors cursor-pointer ${
              form.kind === "promo_code"
                ? "bg-[#171717] text-[#ECEDE7] border-[#171717]"
                : "border-[#171717]/35 hover:border-[#171717]"
            }`}
          >
            <p className="font-bold uppercase tracking-[0.05em]">Promo Code</p>
            <p className="text-[10px] opacity-75 mt-0.5">
              Guests enter a secret code (e.g. KARIBU10) in the booking calculator.
            </p>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-[11px]">
          <div className={form.kind === "promo_code" ? "" : "sm:col-span-2"}>
            <label className="block text-[9.5px] uppercase text-[#171717]/60">
              Title *
            </label>
            <input
              required
              placeholder={
                form.kind === "offer"
                  ? "e.g. Coastal Escape Offer"
                  : "e.g. Returning Guest Promo"
              }
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="nr-input"
            />
          </div>

          {form.kind === "promo_code" && (
            <div>
              <label className="block text-[9.5px] uppercase text-[#171717]/60">
                Promo Code *
              </label>
              <input
                required
                placeholder="e.g. KARIBU15"
                value={form.code}
                onChange={(e) =>
                  setForm({
                    ...form,
                    code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""),
                  })
                }
                className="nr-input font-bold uppercase tracking-[0.08em]"
              />
            </div>
          )}

          <div>
            <label className="block text-[9.5px] uppercase text-[#171717]/60">
              Discount Type
            </label>
            <select
              value={form.discount_type}
              onChange={(e) =>
                setForm({
                  ...form,
                  discount_type: e.target.value as PromotionDiscountType,
                })
              }
              className="nr-input bg-[#ECEDE7]"
            >
              <option value="percentage">Percentage (% Off)</option>
              <option value="fixed_usd">Fixed Amount ($ USD Off)</option>
              <option value="fixed_tzs">Fixed Amount (TSh TZS Off)</option>
            </select>
          </div>

          <div>
            <label className="block text-[9.5px] uppercase text-[#171717]/60">
              Discount Value ({form.discount_type === "percentage" ? "%" : form.discount_type === "fixed_tzs" ? "TZS" : "USD"}) *
            </label>
            <input
              type="number"
              required
              min={1}
              max={form.discount_type === "percentage" ? 90 : undefined}
              value={form.discount_value}
              onChange={(e) =>
                setForm({ ...form, discount_value: Number(e.target.value) })
              }
              className="nr-input font-bold"
            />
          </div>
        </div>

        {previewDiscountHint && (
          <p className="text-[10px] text-[#4C9A4A]">{previewDiscountHint}</p>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
          <div>
            <label className="block text-[9.5px] uppercase text-[#171717]/60">
              Badge Text (Optional)
            </label>
            <input
              placeholder="Auto (e.g. 15% OFF)"
              value={form.badge_text}
              onChange={(e) => setForm({ ...form, badge_text: e.target.value })}
              className="nr-input"
            />
          </div>
          <div>
            <label className="block text-[9.5px] uppercase text-[#171717]/60">
              Min Nights
            </label>
            <input
              type="number"
              min={1}
              value={form.min_nights}
              onChange={(e) =>
                setForm({ ...form, min_nights: Number(e.target.value) })
              }
              className="nr-input"
            />
          </div>
          <div>
            <label className="block text-[9.5px] uppercase text-[#171717]/60">
              Valid From (Optional)
            </label>
            <input
              type="date"
              value={form.start_date}
              onChange={(e) => setForm({ ...form, start_date: e.target.value })}
              className="nr-input"
            />
          </div>
          <div>
            <label className="block text-[9.5px] uppercase text-[#171717]/60">
              Valid Until (Optional)
            </label>
            <input
              type="date"
              value={form.end_date}
              onChange={(e) => setForm({ ...form, end_date: e.target.value })}
              className="nr-input"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#171717]/15">
          <div className="flex flex-wrap items-center gap-4 text-[11px]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                className="accent-[#171717]"
              />
              <span>Active immediately</span>
            </label>

            {form.kind === "promo_code" && (
              <div className="flex items-center gap-2">
                <label className="text-[9.5px] uppercase text-[#171717]/60">
                  Max Uses:
                </label>
                <input
                  type="number"
                  min={1}
                  placeholder="Unlimited"
                  value={form.max_uses}
                  onChange={(e) => setForm({ ...form, max_uses: e.target.value })}
                  className="w-24 border-b border-[#171717]/40 bg-transparent px-1 py-0.5 text-[11px] focus:outline-none focus:border-[#171717]"
                />
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={busy}
            className="nr-pill nr-pill-dark !py-2 !px-5 !text-[10px] cursor-pointer disabled:opacity-45"
          >
            <span className="nr-pill-dot" />
            <span>
              {busy
                ? "SAVING..."
                : editingId
                  ? "SAVE CHANGES"
                  : form.kind === "offer"
                    ? "CREATE OFFER"
                    : "CREATE PROMO CODE"}
            </span>
          </button>
        </div>
      </form>

      {/* Lists: Automatic Offers + Promo Codes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Automatic Offers */}
        <div className="border border-[#171717] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#171717]/20 pb-2.5">
            <div>
              <p className="text-[9px] uppercase tracking-[0.08em] text-[#171717]/55">
                AUTOMATIC SITE-WIDE DISCOUNTS
              </p>
              <h3 className="nr-h2 text-[16px]">OFFERS ({offers.length})</h3>
            </div>
          </div>

          {offers.length === 0 ? (
            <p className="text-[11px] text-[#171717]/60 py-4">
              No automatic offers yet. Create one above to display a strikethrough discount on live prices.
            </p>
          ) : (
            <div className="space-y-3">
              {offers.map((row) => {
                const item = toPromotionItem(row)
                const calc = computePromotionDiscount(item, baseUsd, baseTzs, rate)
                return (
                  <div
                    key={row.id}
                    className={`border p-3.5 space-y-2.5 text-[11px] ${
                      row.is_active ? "border-[#171717]" : "border-[#171717]/30 opacity-70"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-[12px]">{row.title}</span>
                          <span className="px-1.5 py-0.5 bg-[#4C9A4A] text-[#ECEDE7] text-[9px] uppercase">
                            {getPromotionBadge(item)}
                          </span>
                        </div>
                        <p className="text-[10px] text-[#171717]/65 mt-0.5">
                          Base rate:{" "}
                          <span className="line-through">
                            {formatActivePrice(baseUsd, baseTzs, displayMode)}
                          </span>{" "}
                          →{" "}
                          <strong className="text-[#171717]">
                            {formatActivePrice(calc.finalUsd, calc.finalTzs, displayMode)}/nt
                          </strong>
                          {row.min_nights > 1 ? ` · Min ${row.min_nights} nights` : ""}
                        </p>
                        {(row.start_date || row.end_date) && (
                          <p className="text-[9.5px] text-[#171717]/55">
                            Window: {row.start_date || "Now"} → {row.end_date || "No end"}
                          </p>
                        )}
                      </div>

                      <span
                        className={`px-2 py-0.5 text-[9px] uppercase border ${
                          row.is_active
                            ? "border-[#4C9A4A] text-[#4C9A4A]"
                            : "border-[#171717]/35 text-[#171717]/55"
                        }`}
                      >
                        {row.is_active ? "Active" : "Paused"}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#171717]/15 text-[9.5px]">
                      <button
                        type="button"
                        disabled={busyRowId === row.id}
                        onClick={() => toggleActive(row)}
                        className="px-2.5 py-1 border border-[#171717] uppercase hover:bg-[#171717] hover:text-[#ECEDE7] cursor-pointer"
                      >
                        {row.is_active ? "Pause" : "Activate"}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(row)}
                        className="px-2.5 py-1 border border-[#171717]/45 uppercase hover:border-[#171717] cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={busyRowId === row.id}
                        onClick={() => removePromo(row)}
                        className="ml-auto text-[#D93829] uppercase hover:underline cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Promo Codes */}
        <div className="border border-[#171717] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#171717]/20 pb-2.5">
            <div>
              <p className="text-[9px] uppercase tracking-[0.08em] text-[#171717]/55">
                GUEST-ENTERED BOOKING CODES
              </p>
              <h3 className="nr-h2 text-[16px]">PROMO CODES ({promoCodes.length})</h3>
            </div>
          </div>

          {promoCodes.length === 0 ? (
            <p className="text-[11px] text-[#171717]/60 py-4">
              No promo codes yet. Create a code like KARIBU10 for guests to apply at checkout.
            </p>
          ) : (
            <div className="space-y-3">
              {promoCodes.map((row) => {
                const item = toPromotionItem(row)
                return (
                  <div
                    key={row.id}
                    className={`border p-3.5 space-y-2.5 text-[11px] ${
                      row.is_active ? "border-[#171717]" : "border-[#171717]/30 opacity-70"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 bg-[#171717] text-[#ECEDE7] font-bold text-[10.5px] tracking-[0.1em]">
                            {row.code}
                          </span>
                          <span className="px-1.5 py-0.5 bg-[#4C9A4A] text-[#ECEDE7] text-[9px] uppercase">
                            {getPromotionBadge(item)}
                          </span>
                        </div>
                        <p className="font-bold mt-1">{row.title}</p>
                        <p className="text-[10px] text-[#171717]/65">
                          Min {row.min_nights} nt · Used {row.uses_count}
                          {row.max_uses != null ? ` / ${row.max_uses}` : " (unlimited)"}
                        </p>
                        {(row.start_date || row.end_date) && (
                          <p className="text-[9.5px] text-[#171717]/55">
                            Window: {row.start_date || "Now"} → {row.end_date || "No end"}
                          </p>
                        )}
                      </div>

                      <span
                        className={`px-2 py-0.5 text-[9px] uppercase border ${
                          row.is_active
                            ? "border-[#4C9A4A] text-[#4C9A4A]"
                            : "border-[#171717]/35 text-[#171717]/55"
                        }`}
                      >
                        {row.is_active ? "Active" : "Paused"}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#171717]/15 text-[9.5px]">
                      <button
                        type="button"
                        disabled={busyRowId === row.id}
                        onClick={() => toggleActive(row)}
                        className="px-2.5 py-1 border border-[#171717] uppercase hover:bg-[#171717] hover:text-[#ECEDE7] cursor-pointer"
                      >
                        {row.is_active ? "Pause" : "Activate"}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(row)}
                        className="px-2.5 py-1 border border-[#171717]/45 uppercase hover:border-[#171717] cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (row.code) {
                            navigator.clipboard?.writeText(row.code)
                            notify(`Copied promo code ${row.code}`)
                          }
                        }}
                        className="px-2.5 py-1 border border-[#171717]/45 uppercase hover:border-[#171717] cursor-pointer"
                      >
                        Copy Code
                      </button>
                      <button
                        type="button"
                        disabled={busyRowId === row.id}
                        onClick={() => removePromo(row)}
                        className="ml-auto text-[#D93829] uppercase hover:underline cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
