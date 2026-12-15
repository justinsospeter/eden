import { NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { requireAdminSession } from "@/lib/supabase/auth-server"
import { friendlyApiError } from "@/lib/errors/friendly"

const VALID_KINDS = new Set(["offer", "promo_code"])
const VALID_DISCOUNT_TYPES = new Set(["percentage", "fixed_usd", "fixed_tzs"])

function normalizeCode(raw: unknown): string | null {
  if (raw == null) return null
  const cleaned = String(raw).trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "")
  return cleaned.length > 0 ? cleaned : null
}

export async function POST(request: Request) {
  const auth = await requireAdminSession(["owner", "manager"])
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status })
  }

  try {
    const body = await request.json()
    const propertyId = String(body.property_id || "").trim()
    const kind = String(body.kind || "offer").trim()
    const title = String(body.title || "").trim()
    const code = kind === "promo_code" ? normalizeCode(body.code) : null
    const badgeText = body.badge_text ? String(body.badge_text).trim().slice(0, 40) : null
    const discountType = String(body.discount_type || "percentage").trim()
    const discountValue = Number(body.discount_value || 0)
    const minNights = Math.max(1, Math.round(Number(body.min_nights || 1)))
    const startDate = body.start_date ? String(body.start_date).trim() : null
    const endDate = body.end_date ? String(body.end_date).trim() : null
    const maxUses =
      body.max_uses != null && body.max_uses !== ""
        ? Math.max(1, Math.round(Number(body.max_uses)))
        : null
    const isActive = body.is_active !== false

    if (!propertyId || title.length < 2) {
      return NextResponse.json(
        { ok: false, error: "Please enter a title for this offer or promo code." },
        { status: 400 }
      )
    }
    if (!VALID_KINDS.has(kind)) {
      return NextResponse.json(
        { ok: false, error: "Please choose either an Automatic Offer or a Promo Code." },
        { status: 400 }
      )
    }
    if (kind === "promo_code" && (!code || code.length < 3)) {
      return NextResponse.json(
        { ok: false, error: "Promo codes must be at least 3 letters or numbers (e.g. KARIBU15)." },
        { status: 400 }
      )
    }
    if (!VALID_DISCOUNT_TYPES.has(discountType)) {
      return NextResponse.json(
        { ok: false, error: "Please choose a valid discount type." },
        { status: 400 }
      )
    }
    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      return NextResponse.json(
        { ok: false, error: "Please enter a discount value greater than zero." },
        { status: 400 }
      )
    }
    if (discountType === "percentage" && discountValue > 90) {
      return NextResponse.json(
        { ok: false, error: "Percentage discounts cannot exceed 90%." },
        { status: 400 }
      )
    }
    if (startDate && endDate && endDate < startDate) {
      return NextResponse.json(
        { ok: false, error: "The end date must be on or after the start date." },
        { status: 400 }
      )
    }

    const { data, error } = await auth.supabase
      .from("promotions")
      .insert({
        property_id: propertyId,
        kind,
        title,
        code,
        badge_text: badgeText,
        discount_type: discountType,
        discount_value: discountValue,
        min_nights: minNights,
        start_date: startDate || null,
        end_date: endDate || null,
        max_uses: maxUses,
        is_active: isActive,
        is_demo: false,
      })
      .select("*")
      .single()

    if (error) {
      console.error("[Admin POST /api/admin/promotions]", error.message)
      if (error.message.includes("idx_promotions_unique_code") || error.message.toLowerCase().includes("duplicate")) {
        return NextResponse.json(
          { ok: false, error: `Promo code "${code}" already exists. Please choose a different code.` },
          { status: 409 }
        )
      }
      return NextResponse.json(
        { ok: false, error: friendlyApiError(error.message, "We couldn't save that promotion right now.") },
        { status: 400 }
      )
    }

    revalidatePath("/")
    return NextResponse.json({ ok: true, promotion: data })
  } catch {
    return NextResponse.json(
      { ok: false, error: "Please check your promotion details and try again." },
      { status: 400 }
    )
  }
}

export async function PATCH(request: Request) {
  const auth = await requireAdminSession(["owner", "manager"])
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status })
  }

  try {
    const body = await request.json()
    const id = String(body.id || "").trim()
    const patch = (body.patch || body) as Record<string, unknown>

    if (!id) {
      return NextResponse.json(
        { ok: false, error: "Please choose a promotion to update." },
        { status: 400 }
      )
    }

    const allowed: Record<string, unknown> = {}
    if (patch.title !== undefined) allowed.title = String(patch.title).trim()
    if (patch.kind !== undefined && VALID_KINDS.has(String(patch.kind))) {
      allowed.kind = String(patch.kind)
    }
    if (patch.code !== undefined) {
      allowed.code = patch.kind === "offer" ? null : normalizeCode(patch.code)
    }
    if (patch.badge_text !== undefined) {
      allowed.badge_text = patch.badge_text ? String(patch.badge_text).trim().slice(0, 40) : null
    }
    if (patch.discount_type !== undefined && VALID_DISCOUNT_TYPES.has(String(patch.discount_type))) {
      allowed.discount_type = String(patch.discount_type)
    }
    if (patch.discount_value !== undefined) {
      const val = Number(patch.discount_value)
      if (!Number.isFinite(val) || val <= 0) {
        return NextResponse.json(
          { ok: false, error: "Please enter a discount value greater than zero." },
          { status: 400 }
        )
      }
      allowed.discount_value = val
    }
    if (patch.min_nights !== undefined) {
      allowed.min_nights = Math.max(1, Math.round(Number(patch.min_nights || 1)))
    }
    if (patch.start_date !== undefined) {
      allowed.start_date = patch.start_date ? String(patch.start_date).trim() : null
    }
    if (patch.end_date !== undefined) {
      allowed.end_date = patch.end_date ? String(patch.end_date).trim() : null
    }
    if (patch.max_uses !== undefined) {
      allowed.max_uses =
        patch.max_uses != null && patch.max_uses !== ""
          ? Math.max(1, Math.round(Number(patch.max_uses)))
          : null
    }
    if (patch.is_active !== undefined) {
      allowed.is_active = Boolean(patch.is_active)
    }

    if (Object.keys(allowed).length === 0) {
      return NextResponse.json(
        { ok: false, error: "No promotion changes were provided." },
        { status: 400 }
      )
    }

    const { data, error } = await auth.supabase
      .from("promotions")
      .update(allowed)
      .eq("id", id)
      .select("*")
      .single()

    if (error) {
      console.error("[Admin PATCH /api/admin/promotions]", error.message)
      if (error.message.includes("idx_promotions_unique_code") || error.message.toLowerCase().includes("duplicate")) {
        return NextResponse.json(
          { ok: false, error: "That promo code is already in use. Please pick another code." },
          { status: 409 }
        )
      }
      return NextResponse.json(
        { ok: false, error: friendlyApiError(error.message, "We couldn't update that promotion right now.") },
        { status: 400 }
      )
    }

    revalidatePath("/")
    return NextResponse.json({ ok: true, promotion: data })
  } catch {
    return NextResponse.json(
      { ok: false, error: "Please check your promotion details and try again." },
      { status: 400 }
    )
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
    return NextResponse.json(
      { ok: false, error: "Please choose a promotion to remove." },
      { status: 400 }
    )
  }

  const { error } = await auth.supabase.from("promotions").delete().eq("id", id)
  if (error) {
    console.error("[Admin DELETE /api/admin/promotions]", error.message)
    return NextResponse.json(
      { ok: false, error: friendlyApiError(error.message, "We couldn't remove that promotion right now.") },
      { status: 400 }
    )
  }

  revalidatePath("/")
  return NextResponse.json({ ok: true })
}
