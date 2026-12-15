import { NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { requireAdminSession } from "@/lib/supabase/auth-server"
import { friendlyApiError } from "@/lib/errors/friendly"

const ALLOWED_FIELDS = new Set([
  "name",
  "slug",
  "tagline",
  "home_eyebrow",
  "home_intro",
  "stamp_text",
  "location_label",
  "city",
  "country",
  "latitude",
  "longitude",
  "nightly_rate_usd",
  "nightly_rate_tzs",
  "cleaning_fee_usd",
  "cleaning_fee_tzs",
  "price_display_mode",
  "usd_to_tzs_rate",
  "auto_convert_currency",
  "direct_discount_pct",
  "weekly_discount_pct",
  "free_transfer_min_nights",
  "max_guests",
  "bedrooms",
  "beds",
  "bathrooms",
  "wifi_mbps",
  "area_sqm",
  "check_in_time",
  "check_out_time",
  "min_nights",
  "rating",
  "review_count",
  "airbnb_url",
  "whatsapp_number",
  "host_email",
  "host_name",
  "host_role",
  "host_superhost_since",
  "host_bio",
  "host_note",
  "host_response_time",
  "host_languages",
  "host_avatar_url",
  "hero_bw_image",
  "hero_main_image",
  "seo_title",
  "seo_description",
  "seo_keywords",
  "overview_heading",
  "editorial_intro",
  "editorial_story",
  "highlights",
  "spaces",
  "amenities",
  "amenity_showcase_images",
  "seasonal_rates",
  "house_rules",
  "faqs",
  "rating_breakdown",
  "neighborhood_title",
  "neighborhood_description",
  "travel_times",
  "arrival_title",
  "arrival_note",
  "ical_import_url",
  "footer_note",
  "is_published",
  "published_sections",
])

const MANAGER_ALLOWED_FIELDS = new Set([
  "nightly_rate_usd",
  "nightly_rate_tzs",
  "cleaning_fee_usd",
  "cleaning_fee_tzs",
  "price_display_mode",
  "usd_to_tzs_rate",
  "auto_convert_currency",
  "direct_discount_pct",
  "weekly_discount_pct",
  "free_transfer_min_nights",
  "min_nights",
  "ical_import_url",
])

export async function PATCH(request: Request) {
  const auth = await requireAdminSession(["owner", "editor", "manager"])
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status })
  }

  try {
    const body = await request.json()
    const id = String(body.id || "")
    const patch = body.patch as Record<string, unknown>

    if (!id || !patch || typeof patch !== "object") {
      return NextResponse.json(
        { ok: false, error: "No changes were detected to save." },
        { status: 400 }
      )
    }

    const fieldSet =
      auth.role === "manager" ? MANAGER_ALLOWED_FIELDS : ALLOWED_FIELDS

    const sanitized: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(patch)) {
      if (fieldSet.has(k)) {
        sanitized[k] = v
      }
    }

    if (Object.keys(sanitized).length === 0) {
      return NextResponse.json(
        { ok: false, error: "No valid changes were provided." },
        { status: 400 }
      )
    }

    const { data, error } = await auth.supabase
      .from("properties")
      .update(sanitized)
      .eq("id", id)
      .select("*")
      .single()

    if (error) {
      console.error("[Admin PATCH /api/admin/property]", error.message)
      return NextResponse.json(
        { ok: false, error: friendlyApiError(error.message, "We couldn't save your website changes right now. Please try again.") },
        { status: 400 }
      )
    }

    revalidatePath("/")
    revalidatePath("/sitemap.xml")

    return NextResponse.json({ ok: true, property: data })
  } catch (err) {
    console.error("[Admin PATCH /api/admin/property]", err)
    return NextResponse.json({ ok: false, error: "Please check your entries and try again." }, { status: 400 })
  }
}
