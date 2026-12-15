import type {
  AmenityGroup,
  AmenityShowcaseImage,
  NearbyCategory,
  PriceDisplayMode,
  PublishedSections,
  SeasonalRate,
  SpaceCategory,
  SpaceRoom,
  TravelTimeItem,
} from "@/lib/data/property"
import type { PromotionDiscountType } from "@/lib/pricing/currency"

export type AdminPropertyRow = {
  id: string
  slug: string
  name: string
  tagline: string
  home_eyebrow: string
  home_intro: string
  stamp_text: string
  location_label: string
  city: string
  country: string
  latitude: number
  longitude: number
  nightly_rate_usd: number
  nightly_rate_tzs?: number | null
  cleaning_fee_usd: number
  cleaning_fee_tzs?: number | null
  price_display_mode?: PriceDisplayMode
  usd_to_tzs_rate?: number
  auto_convert_currency?: boolean
  direct_discount_pct: number
  weekly_discount_pct: number
  free_transfer_min_nights: number
  max_guests: number
  bedrooms: number
  beds: number
  bathrooms: number
  wifi_mbps: number
  area_sqm: number
  check_in_time: string
  check_out_time: string
  min_nights: number
  rating: number
  review_count: number
  airbnb_url: string | null
  whatsapp_number: string
  host_email: string
  host_name: string
  host_role: string
  host_superhost_since: string
  host_bio: string
  host_note: string
  host_response_time: string
  host_languages: string[]
  host_avatar_url: string | null
  hero_bw_image: string
  hero_main_image: string
  seo_title: string
  seo_description: string
  seo_keywords: string[]
  overview_heading: string
  editorial_intro: string
  editorial_story: string[]
  highlights: { label: string; value: string; detail: string }[]
  spaces: SpaceRoom[]
  amenities: AmenityGroup[]
  amenity_showcase_images: AmenityShowcaseImage[]
  seasonal_rates: SeasonalRate[]
  house_rules: { title: string; detail: string }[]
  faqs: { q: string; a: string }[]
  rating_breakdown: { label: string; score: number }[]
  neighborhood_title: string
  neighborhood_description: string
  travel_times: TravelTimeItem[]
  arrival_title: string
  arrival_note: string
  ical_import_url: string | null
  footer_note: string
  is_published: boolean
  published_sections?: Partial<PublishedSections>
  updated_at: string
}

export type GalleryRow = {
  id: string
  property_id: string
  url: string
  alt: string
  caption: string | null
  space_category: SpaceCategory
  is_hero: boolean
  position: number
}

export type NearbyRow = {
  id: string
  property_id: string
  name: string
  category: NearbyCategory
  travel_time: string
  travel_mode: "walk" | "drive" | "boat"
  latitude: number
  longitude: number
  host_tip: string
  position: number
}

export type ReviewRow = {
  id: string
  property_id: string
  guest_name: string
  guest_origin: string
  stay_month: string
  rating: number
  quote: string
  is_published: boolean
  created_at: string
}

export type InquiryRow = {
  id: string
  property_id: string | null
  property_slug: string
  guest_name: string
  guest_email: string
  guest_phone: string | null
  check_in: string
  check_out: string
  guests: number
  estimated_total_usd: number | null
  promo_code?: string | null
  promo_title?: string | null
  discount_usd?: number | null
  message: string | null
  host_notes: string | null
  status: "new" | "replied" | "confirmed" | "declined"
  created_at: string
}

export type BookingRow = {
  id: string
  property_id: string
  inquiry_id: string | null
  confirmation_code: string
  source: "direct" | "airbnb" | "whatsapp" | "owner"
  status: "pending" | "confirmed" | "checked_in" | "completed" | "cancelled"
  payment_status: "unpaid" | "deposit_paid" | "paid" | "refunded"
  guest_name: string
  guest_email: string | null
  guest_phone: string | null
  check_in: string
  check_out: string
  guests: number
  nightly_rate_usd: number
  cleaning_fee_usd: number
  total_usd: number
  gate_code: string | null
  host_notes: string | null
  created_at: string
}

export type BlockedDateRow = {
  id: string
  property_id: string
  booking_id: string | null
  start_date: string
  end_date: string
  reason: "booked" | "owner" | "maintenance" | "airbnb_sync"
  label: string | null
}

export type RateOverrideRow = {
  id: string
  property_id: string
  start_date: string
  end_date: string
  nightly_rate_usd: number
  nightly_rate_tzs?: number | null
  label: string
}

export type PromotionRow = {
  id: string
  property_id: string
  kind: "offer" | "promo_code"
  title: string
  code: string | null
  badge_text: string | null
  discount_type: PromotionDiscountType
  discount_value: number
  min_nights: number
  start_date: string | null
  end_date: string | null
  max_uses: number | null
  uses_count: number
  is_active: boolean
  is_demo?: boolean
  created_at: string
  updated_at?: string
}

import type { AdminRole } from "@/lib/auth/roles"

export type AdminUserRow = {
  id: string
  email: string
  full_name: string | null
  role: AdminRole
  is_temporary: boolean
  invited_by: string | null
  status: "active" | "invited" | "revoked"
  last_sign_in_at: string | null
  created_at: string
}

export type AdminPayload = {
  appMode: "demo" | "live"
  adminEmail: string
  adminUserId: string
  role: AdminRole
  property: AdminPropertyRow
  gallery: GalleryRow[]
  nearby: NearbyRow[]
  reviews: ReviewRow[]
  bookings: BookingRow[]
  inquiries: InquiryRow[]
  blockedDates: BlockedDateRow[]
  rateOverrides: RateOverrideRow[]
  promotions: PromotionRow[]
  adminUsers: AdminUserRow[]
}
