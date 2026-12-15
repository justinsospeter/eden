import { NextResponse } from "next/server"
import { requireAdminSession } from "@/lib/supabase/auth-server"
import { friendlyApiError } from "@/lib/errors/friendly"

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"])

export async function POST(request: Request) {
  const auth = await requireAdminSession(["owner", "editor"])
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status })
  }

  try {
    const formData = await request.formData()
    const file = formData.get("file") as File | null
    const folder = String(formData.get("folder") || "villa").replace(/[^a-z0-9-_]/gi, "")

    if (!file) {
      return NextResponse.json({ ok: false, error: "Please select a photo to upload." }, { status: 400 })
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { ok: false, error: "Please choose a JPG, PNG, WebP, or AVIF image." },
        { status: 400 }
      )
    }

    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { ok: false, error: "That photo is larger than 10 MB. Please choose a smaller image." },
        { status: 400 }
      )
    }

    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg"
    const cleanBase = file.name
      .replace(/\.[^/.]+$/, "")
      .replace(/[^a-z0-9-_]/gi, "-")
      .toLowerCase()
      .slice(0, 40)
    const objectPath = `${folder}/${Date.now()}-${cleanBase || "photo"}.${ext}`

    const arrayBuffer = await file.arrayBuffer()
    const { error: uploadError } = await auth.supabase.storage
      .from("eden-media")
      .upload(objectPath, arrayBuffer, {
        contentType: file.type,
        upsert: true,
      })

    if (uploadError) {
      console.error("[Admin POST /api/admin/upload]", uploadError.message)
      return NextResponse.json(
        { ok: false, error: friendlyApiError(uploadError.message, "We couldn't upload that photo right now. Please try again.") },
        { status: 400 }
      )
    }

    const {
      data: { publicUrl },
    } = auth.supabase.storage.from("eden-media").getPublicUrl(objectPath)

    return NextResponse.json({ ok: true, url: publicUrl, path: objectPath })
  } catch (err) {
    console.error("[Admin POST /api/admin/upload]", err)
    return NextResponse.json({ ok: false, error: "We couldn't upload that photo. Please try again." }, { status: 500 })
  }
}
