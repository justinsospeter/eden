"use client"

import React, { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { normalizeAdminRole } from "@/lib/auth/roles"
import { friendlyAuthError } from "@/lib/errors/friendly"

export function AdminLogin({ initialError }: { initialError?: string | null }) {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(initialError || null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      const supabase = getSupabaseBrowserClient()
      if (!supabase) {
        setError("Sign-in is temporarily unavailable. Please try again shortly.")
        return
      }

      const { data, error: signInErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })

      if (signInErr) {
        setError(friendlyAuthError(signInErr.message))
        return
      }

      const assignedRole = normalizeAdminRole(data.user?.app_metadata?.role)
      if (!assignedRole) {
        await supabase.auth.signOut()
        setError("This account doesn't have access to the host console. Please contact the property owner.")
        return
      }

      router.refresh()
    } catch {
      setError("We couldn't sign you in right now. Please check your connection and try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-dvh bg-[#ECEDE7] text-[#171717] flex flex-col font-mono">
      <header className="min-h-[48px] border-b border-[#171717] px-4 sm:px-6 py-2 flex items-center justify-between gap-3">
        <Link href="/" className="text-[10px] sm:text-[11px] uppercase tracking-[0.06em] hover:underline whitespace-nowrap">
          ← Live Site
        </Link>
        <span className="font-display text-[13px] sm:text-[16px] tracking-[0.12em] uppercase whitespace-nowrap">
          EDEN · HOST CONSOLE
        </span>
        <span className="hidden sm:inline w-[72px]" />
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-[440px] border border-[#171717] bg-[#ECEDE7] p-5 sm:p-8 space-y-5 sm:space-y-6">
          <div className="space-y-1.5 border-b border-[#171717] pb-4 sm:pb-5">
            <p className="text-[9.5px] sm:text-[10px] uppercase tracking-[0.1em] text-[#171717]/55">
              PROPERTY OPERATIONS &amp; FULL-SITE CMS
            </p>
            <h1 className="nr-h2 text-[22px] sm:text-[26px]">HOST SIGN IN</h1>
            <p className="text-[11.5px] text-[#171717]/75 leading-relaxed">
              Manage bookings, visitor analytics, availability, pricing overrides, team roles, and every element of the Eden website.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-[10px] uppercase tracking-[0.08em] text-[#171717]/60 mb-1">
                Admin Email
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@domain.com"
                className="nr-input"
              />
            </div>

            <div>
              <label className="block text-[10px] uppercase tracking-[0.08em] text-[#171717]/60 mb-1">
                Password
              </label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="nr-input"
              />
            </div>

            {error && (
              <p
                role="alert"
                className="text-[11.5px] text-[#D93829] border-l-2 border-[#D93829] pl-3 py-1"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="nr-pill nr-pill-dark w-full justify-center cursor-pointer disabled:opacity-45"
            >
              <span aria-hidden className="nr-pill-dot" />
              <span>{loading ? "VERIFYING SESSION..." : "SIGN IN TO ADMIN"}</span>
            </button>
          </form>

          <p className="text-[10px] text-[#171717]/50 leading-relaxed border-t border-[#171717]/20 pt-4">
            Role-based access control enabled for Owners, Property Managers, Content Editors, and Analysts.
          </p>
        </div>
      </main>
    </div>
  )
}
