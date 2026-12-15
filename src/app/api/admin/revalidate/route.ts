import { NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { requireAdminSession } from "@/lib/supabase/auth-server"

export async function POST() {
  const auth = await requireAdminSession(["owner", "manager", "editor"])
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status })
  }

  revalidatePath("/")
  revalidatePath("/sitemap.xml")
  revalidatePath("/api/ical")

  return NextResponse.json({ ok: true, revalidatedAt: new Date().toISOString() })
}
