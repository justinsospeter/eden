export type PriceDisplayMode = "usd" | "tzs"

export type PromotionDiscountType = "percentage" | "fixed_usd" | "fixed_tzs"

export type PromotionItem = {
  id: string
  kind: "offer" | "promo_code"
  title: string
  code: string | null
  badgeText: string | null
  discountType: PromotionDiscountType
  discountValue: number
  minNights: number
  startDate: string | null
  endDate: string | null
  maxUses: number | null
  usesCount: number
  isActive: boolean
}

export const DEFAULT_USD_TO_TZS_RATE = 2700

export function sanitizeExchangeRate(rate: number | null | undefined): number {
  const n = Number(rate)
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_USD_TO_TZS_RATE
}

export function usdToTzs(usd: number, rate: number): number {
  const r = sanitizeExchangeRate(rate)
  return Math.max(0, Math.round(Number(usd || 0) * r))
}

export function tzsToUsd(tzs: number, rate: number): number {
  const r = sanitizeExchangeRate(rate)
  return Math.max(0, Math.round(Number(tzs || 0) / r))
}

export function resolveTzsAmount(
  usd: number,
  customTzs: number | null | undefined,
  rate: number,
  autoConvert: boolean
): number {
  if (autoConvert || customTzs == null || !Number.isFinite(Number(customTzs)) || Number(customTzs) < 0) {
    return usdToTzs(usd, rate)
  }
  return Math.round(Number(customTzs))
}

export function formatUsd(amount: number): string {
  const n = Math.max(0, Math.round(Number(amount || 0)))
  return `$${n.toLocaleString("en-US")}`
}

export function formatTzs(amount: number, compact = false): string {
  const n = Math.max(0, Math.round(Number(amount || 0)))
  if (compact && n >= 1_000_000) {
    const millions = n / 1_000_000
    const formatted = Number.isInteger(millions) ? millions.toString() : millions.toFixed(2).replace(/0+$/, "").replace(/\.$/, "")
    return `TSh ${formatted}M`
  }
  if (compact && n >= 10_000) {
    const thousands = Math.round(n / 1_000)
    return `TSh ${thousands.toLocaleString("en-US")}k`
  }
  return `TSh ${n.toLocaleString("en-US")}`
}

export function formatActivePrice(
  usd: number,
  tzs: number,
  mode: PriceDisplayMode,
  options?: {
    suffix?: string
    compactTzs?: boolean
  }
): string {
  const suffix = options?.suffix || ""
  if (mode === "tzs") {
    return `${formatTzs(tzs, Boolean(options?.compactTzs))}${suffix}`
  }
  return `${formatUsd(usd)}${suffix}`
}

export function formatDualPrice(
  usd: number,
  tzs: number,
  mode: PriceDisplayMode,
  options?: {
    suffix?: string
    compactTzs?: boolean
    separator?: string
  }
): {
  primary: string
  secondary: string | null
  inline: string
} {
  const formatted = formatActivePrice(usd, tzs, mode, options)
  return { primary: formatted, secondary: null, inline: formatted }
}

export function getPromotionBadge(promo: Pick<PromotionItem, "badgeText" | "discountType" | "discountValue">): string {
  if (promo.badgeText && promo.badgeText.trim()) return promo.badgeText.trim()
  if (promo.discountType === "percentage") {
    return `${Number(promo.discountValue)}% OFF`
  }
  if (promo.discountType === "fixed_tzs") {
    return `${formatTzs(promo.discountValue, true)} OFF`
  }
  return `${formatUsd(promo.discountValue)} OFF`
}

export function isPromotionDateActive(
  promo: Pick<PromotionItem, "isActive" | "startDate" | "endDate" | "maxUses" | "usesCount">,
  referenceIso?: string
): boolean {
  if (!promo.isActive) return false
  if (promo.maxUses != null && promo.usesCount >= promo.maxUses) return false
  const ref = referenceIso || new Date().toISOString().slice(0, 10)
  if (promo.startDate && ref < promo.startDate) return false
  if (promo.endDate && ref > promo.endDate) return false
  return true
}

export function computePromotionDiscount(
  promo: PromotionItem,
  amountUsd: number,
  amountTzs: number,
  rate: number
): {
  discountUsd: number
  discountTzs: number
  finalUsd: number
  finalTzs: number
  badge: string
} {
  const safeUsd = Math.max(0, Number(amountUsd || 0))
  const safeTzs = Math.max(0, Number(amountTzs || 0))
  let discountUsd = 0
  let discountTzs = 0

  if (promo.discountType === "percentage") {
    const pct = Math.min(95, Math.max(0, Number(promo.discountValue || 0)))
    discountUsd = Math.round(safeUsd * (pct / 100))
    discountTzs = Math.round(safeTzs * (pct / 100))
  } else if (promo.discountType === "fixed_usd") {
    discountUsd = Math.min(safeUsd, Math.round(Number(promo.discountValue || 0)))
    discountTzs = Math.min(safeTzs, usdToTzs(discountUsd, rate))
  } else if (promo.discountType === "fixed_tzs") {
    discountTzs = Math.min(safeTzs, Math.round(Number(promo.discountValue || 0)))
    discountUsd = Math.min(safeUsd, tzsToUsd(discountTzs, rate))
  }

  return {
    discountUsd,
    discountTzs,
    finalUsd: Math.max(0, safeUsd - discountUsd),
    finalTzs: Math.max(0, safeTzs - discountTzs),
    badge: getPromotionBadge(promo),
  }
}

export type ActiveOfferSummary = {
  offer: PromotionItem
  discountUsd: number
  discountTzs: number
  finalUsd: number
  finalTzs: number
  badge: string
}

/**
 * Picks the best automatic site-wide offer (kind === "offer") for either
 * general nightly price display or a specific stay length & check-in date.
 */
export function getBestAutomaticOffer(
  promotions: PromotionItem[],
  amountUsd: number,
  amountTzs: number,
  rate: number,
  options?: {
    nights?: number
    checkIn?: string
    forDisplayBanner?: boolean
  }
): ActiveOfferSummary | null {
  const refDate = options?.checkIn || new Date().toISOString().slice(0, 10)
  const offers = promotions.filter(
    (p) => p.kind === "offer" && isPromotionDateActive(p, refDate)
  )
  if (offers.length === 0) return null

  const eligible =
    options?.nights != null
      ? offers.filter((o) => options.nights! >= o.minNights)
      : offers

  const pool =
    eligible.length > 0
      ? eligible
      : options?.forDisplayBanner
        ? offers
        : []

  if (pool.length === 0) return null

  let best: ActiveOfferSummary | null = null
  for (const offer of pool) {
    const calc = computePromotionDiscount(offer, amountUsd, amountTzs, rate)
    if (calc.discountUsd <= 0 && calc.discountTzs <= 0) continue
    if (!best || calc.discountUsd > best.discountUsd) {
      best = { offer, ...calc }
    }
  }
  return best
}
