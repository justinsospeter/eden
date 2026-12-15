import { NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { requireAdminSession } from "@/lib/supabase/auth-server"
import { friendlyApiError } from "@/lib/errors/friendly"
import type { AdminRole } from "@/lib/auth/roles"

type CollectionTable = "gallery_images" | "nearby_places" | "reviews"

const TABLES = new Set<CollectionTable>(["gallery_images", "nearby_places", "reviews"])

function allowedRolesForTable(table: CollectionTable): AdminRole[] {
  if (table === "reviews") return ["owner", "manager", "editor"]
  return ["owner", "editor"]
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const table = body.table as CollectionTable
    const record = body.record as Record<string, unknown>

    if (!TABLES.has(table) || !record) {
      return NextResponse.json({ ok: false, error: "Please check your entries and try again." }, { status: 400 })
    }

    const auth = await requireAdminSession(allowedRolesForTable(table))
    if (!auth.ok) {
      return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status })
    }

    const payload = table === "reviews" ? { ...record, is_demo: false } : record

    const { data, error } = await auth.supabase
      .from(table)
      .insert(payload)
      .select("*")
      .single()

    if (error) {
      console.error(`[Admin POST /api/admin/collections:${table}]`, error.message)
      return NextResponse.json(
        { ok: false, error: friendlyApiError(error.message, "We couldn't add that item right now. Please try again.") },
        { status: 400 }
      )
    }

    revalidatePath("/")
    return NextResponse.json({ ok: true, item: data })
  } catch {
    return NextResponse.json({ ok: false, error: "Please review your entries and try again." }, { status: 400 })
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json()
    const table = body.table as CollectionTable
    const id = String(body.id || "")
    const patch = body.patch as Record<string, unknown>

    if (!TABLES.has(table) || !id || !patch) {
      return NextResponse.json({ ok: false, error: "Please select an item to update." }, { status: 400 })
    }

    const auth = await requireAdminSession(allowedRolesForTable(table))
    if (!auth.ok) {
      return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status })
    }

    const { data, error } = await auth.supabase
      .from(table)
      .update(patch)
      .eq("id", id)
      .select("*")
      .single()

    if (error) {
      console.error(`[Admin PATCH /api/admin/collections:${table}]`, error.message)
      return NextResponse.json(
        { ok: false, error: friendlyApiError(error.message, "We couldn't save your changes right now.") },
        { status: 400 }
      )
    }

    revalidatePath("/")
    return NextResponse.json({ ok: true, item: data })
  } catch {
    return NextResponse.json({ ok: false, error: "We couldn't save your changes. Please try again." }, { status: 400 })
  }
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url)
  const table = searchParams.get("table") as CollectionTable
  const id = searchParams.get("id")

  if (!TABLES.has(table) || !id) {
    return NextResponse.json({ ok: false, error: "Please select an item to delete." }, { status: 400 })
  }

  const auth = await requireAdminSession(allowedRolesForTable(table))
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status })
  }

  const { error } = await auth.supabase.from(table).delete().eq("id", id)
  if (error) {
    console.error(`[Admin DELETE /api/admin/collections:${table}]`, error.message)
    return NextResponse.json(
      { ok: false, error: friendlyApiError(error.message, "We couldn't delete that item right now.") },
      { status: 400 }
    )
  }

  revalidatePath("/")
  return NextResponse.json({ ok: true })
}
