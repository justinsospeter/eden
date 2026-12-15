import { Pool } from "pg"

let pool: Pool | null = null

export function getAdminPgPool(): Pool {
  if (!pool) {
    const raw = process.env.DATABASE_URL
    if (!raw) {
      throw new Error("DATABASE_URL is not configured on the server.")
    }
    // Remove sslmode query param so pg uses our explicit TLS config cleanly with Supabase pooler
    let connStr = raw
    try {
      const u = new URL(raw)
      u.searchParams.delete("sslmode")
      connStr = u.toString()
    } catch {
      connStr = raw
    }

    pool = new Pool({
      connectionString: connStr,
      max: 4,
      idleTimeoutMillis: 15000,
      ssl: { rejectUnauthorized: false },
    })
  }
  return pool
}
