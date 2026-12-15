"use client"

import React, { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"
import { friendlyAuthError } from "@/lib/errors/friendly"
import {
  canAccessSection,
  canManageCms,
  canManageOperations,
  getRoleMeta,
  type AdminSectionId,
} from "@/lib/auth/roles"
import type { AdminPayload } from "./types"
import {
  BookingsPanel,
  CalendarPanel,
  DashboardOverviewPanel,
  InquiriesPanel,
  ReviewsPanel,
} from "./operations-panels"
import { CmsStudio } from "./cms-studio"
import { VisitorAnalyticsPanel } from "./visitor-analytics-panel"
import { TeamRolesPanel } from "./team-roles-panel"
import { PromotionsPanel } from "./promotions-panel"

const OPS_NAV: { id: AdminSectionId; label: string }[] = [
  { id: "overview", label: "Dashboard" },
  { id: "analytics", label: "Visitor Monitor" },
  { id: "bookings", label: "Bookings" },
  { id: "inquiries", label: "Inquiries Inbox" },
  { id: "calendar", label: "Availability & Rates" },
  { id: "promotions", label: "Offers & Promos" },
  { id: "reviews", label: "Reviews & Scores" },
]

const CMS_NAV: { id: AdminSectionId; label: string }[] = [
  { id: "cms-identity", label: "Identity, Hero & Pricing" },
  { id: "cms-story", label: "SEO, Story & Highlights" },
  { id: "cms-host", label: "Personal Host Profile" },
  { id: "cms-spaces", label: "Spaces & Suites" },
  { id: "cms-amenities", label: "Amenities & Frames" },
  { id: "cms-gallery", label: "Gallery & Media" },
  { id: "cms-location", label: "Map & What's Near" },
  { id: "cms-rates", label: "Rates, Rules & FAQ" },
]

export function AdminShell({
  initialData,
  initialTab = "overview",
}: {
  initialData: AdminPayload
  initialTab?: AdminSectionId
}) {
  const router = useRouter()
  const [data, setData] = useState<AdminPayload>(initialData)
  const [activeTab, setActiveTab] = useState<AdminSectionId>(initialTab)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [toast, setToast] = useState<{ msg: string; tone: "ok" | "err" } | null>(null)
  const [newPassword, setNewPassword] = useState("")
  const [pwdBusy, setPwdBusy] = useState(false)

  const roleMeta = getRoleMeta(data.role)

  const visibleOpsNav = useMemo(
    () => OPS_NAV.filter((item) => canAccessSection(data.role, item.id)),
    [data.role]
  )
  const visibleCmsNav = useMemo(
    () => CMS_NAV.filter((item) => canAccessSection(data.role, item.id)),
    [data.role]
  )
  const canSeeUsers = canAccessSection(data.role, "users")

  const activeSectionLabel = useMemo(() => {
    const found = [...OPS_NAV, ...CMS_NAV].find((n) => n.id === activeTab)
    if (found) return found.label
    if (activeTab === "users") return "Team & Roles"
    if (activeTab === "account") return "Security & Password"
    return "Dashboard"
  }, [activeTab])

  const navigateSafe = useCallback(
    (target: AdminSectionId) => {
      if (canAccessSection(data.role, target)) {
        setActiveTab(target)
        setMobileMenuOpen(false)
        if (typeof window !== "undefined") {
          const nextUrl = target === "overview" ? "/admin" : `/admin?tab=${encodeURIComponent(target)}`
          window.history.replaceState(null, "", nextUrl)
          try {
            sessionStorage.setItem("eden_admin_tab", target)
          } catch {}
          window.scrollTo({ top: 0, behavior: "instant" })
        }
      } else {
        setToast({
          msg: "You don't have permission to open that section.",
          tone: "err",
        })
      }
    },
    [data.role]
  )

  // Restore last active section if landed on /admin without ?tab= query
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search)
      const urlTab = params.get("tab") as AdminSectionId | null
      if (urlTab && canAccessSection(data.role, urlTab)) {
        setActiveTab(urlTab)
        sessionStorage.setItem("eden_admin_tab", urlTab)
        return
      }
      const saved = sessionStorage.getItem("eden_admin_tab") as AdminSectionId | null
      if (saved && saved !== "overview" && canAccessSection(data.role, saved)) {
        setActiveTab(saved)
        window.history.replaceState(null, "", `/admin?tab=${encodeURIComponent(saved)}`)
      }
    } catch {}
  }, [data.role])

  const notify = useCallback((msg: string, tone: "ok" | "err" = "ok") => {
    setToast({ msg, tone })
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 4200)
    return () => clearTimeout(t)
  }, [toast])

  const reloadAll = useCallback(async () => {
    setRefreshing(true)
    try {
      const res = await fetch("/api/admin/data", { cache: "no-store" })
      const json = await res.json()
      if (res.ok && json.ok) {
        setData(json)
      } else {
        notify(json.error || "We couldn't refresh your dashboard right now. Please try again.", "err")
      }
    } finally {
      setRefreshing(false)
    }
  }, [notify])

  const handleRevalidate = async () => {
    const res = await fetch("/api/admin/revalidate", { method: "POST" })
    if (res.ok) {
      notify("Your live website has been updated.")
    } else {
      notify("We couldn't refresh the live website right now. Please try again.", "err")
    }
  }

  const handleSignOut = async () => {
    try {
      sessionStorage.removeItem("eden_admin_tab")
    } catch {}
    const supabase = getSupabaseBrowserClient()
    if (supabase) await supabase.auth.signOut()
    router.refresh()
  }

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword.length < 8) {
      notify("Password must be at least 8 characters.", "err")
      return
    }
    setPwdBusy(true)
    try {
      const supabase = getSupabaseBrowserClient()
      if (!supabase) return
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) {
        notify(friendlyAuthError(error.message), "err")
      } else {
        setNewPassword("")
        notify("Your password has been updated.")
      }
    } finally {
      setPwdBusy(false)
    }
  }

  const newInquiryCount = data.inquiries.filter((i) => i.status === "new").length
  const activePromoCount = (data.promotions || []).filter((p) => p.is_active).length
  const canPublishCache = canManageCms(data.role) || canManageOperations(data.role)
  const activeCurrency: "usd" | "tzs" =
    data.property.price_display_mode === "tzs" ? "tzs" : "usd"
  const [switchingCurrency, setSwitchingCurrency] = useState(false)

  const handleQuickCurrencySwitch = async (next: "usd" | "tzs") => {
    if (next === activeCurrency || switchingCurrency) return
    setSwitchingCurrency(true)
    try {
      const res = await fetch("/api/admin/property", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: data.property.id,
          patch: { price_display_mode: next },
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        notify(json.error || "We couldn't switch the display currency right now.", "err")
      } else {
        notify(
          next === "tzs"
            ? "Live site currency switched to TZS (TSh)."
            : "Live site currency switched to USD ($)."
        )
        await reloadAll()
      }
    } finally {
      setSwitchingCurrency(false)
    }
  }

  const renderSidebarContent = () => (
    <div className="space-y-5 font-mono">
      <div className="space-y-1">
        <p className="text-[9px] uppercase tracking-[0.12em] text-[#171717]/50 px-2.5 pb-1">
          Operations &amp; Insights
        </p>
        {visibleOpsNav.map((item) => {
          const active = activeTab === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateSafe(item.id)}
              className={`w-full text-left px-2.5 py-2 text-[11px] flex items-center justify-between transition-colors cursor-pointer ${
                active
                  ? "bg-[#171717] text-[#ECEDE7] font-bold"
                  : "text-[#171717]/80 hover:bg-[#171717]/10"
              }`}
            >
              <span>{item.label}</span>
              {item.id === "inquiries" && newInquiryCount > 0 && (
                <span
                  className={`px-1.5 py-0.5 text-[9px] ${
                    active ? "bg-[#4C9A4A] text-[#ECEDE7]" : "bg-[#171717] text-[#ECEDE7]"
                  }`}
                >
                  {newInquiryCount}
                </span>
              )}
              {item.id === "promotions" && activePromoCount > 0 && (
                <span
                  className={`px-1.5 py-0.5 text-[9px] ${
                    active ? "bg-[#4C9A4A] text-[#ECEDE7]" : "bg-[#4C9A4A]/15 text-[#4C9A4A]"
                  }`}
                >
                  {activePromoCount}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {visibleCmsNav.length > 0 && (
        <div className="space-y-1 border-t border-[#171717]/20 pt-4">
          <p className="text-[9px] uppercase tracking-[0.12em] text-[#171717]/50 px-2.5 pb-1">
            Full-Site CMS
          </p>
          {visibleCmsNav.map((item) => {
            const active = activeTab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateSafe(item.id)}
                className={`w-full text-left px-2.5 py-2 text-[11px] transition-colors cursor-pointer ${
                  active
                    ? "bg-[#171717] text-[#ECEDE7] font-bold"
                    : "text-[#171717]/80 hover:bg-[#171717]/10"
                }`}
              >
                {item.label}
              </button>
            )
          })}
        </div>
      )}

      <div className="space-y-1 border-t border-[#171717]/20 pt-4">
        <p className="text-[9px] uppercase tracking-[0.12em] text-[#171717]/50 px-2.5 pb-1">
          Access &amp; Account
        </p>
        {canSeeUsers && (
          <button
            type="button"
            onClick={() => navigateSafe("users")}
            className={`w-full text-left px-2.5 py-2 text-[11px] flex items-center justify-between transition-colors cursor-pointer ${
              activeTab === "users"
                ? "bg-[#171717] text-[#ECEDE7] font-bold"
                : "text-[#171717]/80 hover:bg-[#171717]/10"
            }`}
          >
            <span>Team &amp; Roles</span>
            <span className="text-[9px] opacity-65">{data.adminUsers.length}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => navigateSafe("account")}
          className={`w-full text-left px-2.5 py-2 text-[11px] transition-colors cursor-pointer ${
            activeTab === "account"
              ? "bg-[#171717] text-[#ECEDE7] font-bold"
              : "text-[#171717]/80 hover:bg-[#171717]/10"
          }`}
        >
          Security &amp; Password
        </button>

        {/* Mobile Quick Utility Actions inside Drawer */}
        <div className="lg:hidden pt-3 mt-2 border-t border-[#171717]/15 grid grid-cols-2 gap-2 px-1">
          <button
            type="button"
            onClick={() => {
              reloadAll()
              setMobileMenuOpen(false)
            }}
            className="px-2 py-1.5 border border-[#171717]/40 text-[9.5px] uppercase cursor-pointer"
          >
            {refreshing ? "Syncing..." : "Refresh"}
          </button>
          {canPublishCache && (
            <button
              type="button"
              onClick={() => {
                handleRevalidate()
                setMobileMenuOpen(false)
              }}
              className="px-2 py-1.5 border border-[#171717]/40 text-[9.5px] uppercase cursor-pointer"
            >
              Publish Cache
            </button>
          )}
        </div>

        <div className="px-2.5 pt-2 space-y-0.5 text-[9.5px] text-[#171717]/60">
          <p className="truncate font-bold text-[#171717]">{data.adminEmail}</p>
          <p className="uppercase">
            {roleMeta.label} · {data.appMode}
          </p>
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-dvh bg-[#ECEDE7] text-[#171717] flex flex-col overflow-x-hidden">
      {/* Top Bar — Clean Single-Row on Both Mobile & Desktop */}
      <header className="h-[52px] sticky top-0 z-40 bg-[#ECEDE7]/95 backdrop-blur-sm border-b border-[#171717] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 font-mono">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open admin menu"
            className="lg:hidden px-2 py-1 border border-[#171717] text-[10px] uppercase tracking-[0.06em] shrink-0 cursor-pointer"
          >
            ≡ Menu
          </button>
          <span className="font-display text-[14px] sm:text-[17px] tracking-[0.12em] uppercase whitespace-nowrap truncate">
            {data.property.name} · ADMIN
          </span>
          <span className="hidden xs:inline-block sm:inline-block px-1.5 sm:px-2 py-0.5 bg-[#171717] text-[#ECEDE7] text-[8.5px] sm:text-[9.5px] uppercase tracking-[0.08em] whitespace-nowrap shrink-0">
            ROLE: {roleMeta.shortLabel}
          </span>
          <span
            className={`hidden md:inline-block px-2 py-0.5 text-[9.5px] uppercase tracking-[0.08em] border whitespace-nowrap shrink-0 ${
              data.appMode === "live"
                ? "border-[#4C9A4A] text-[#4C9A4A]"
                : "border-[#171717]/40 text-[#171717]/65"
            }`}
          >
            MODE: {data.appMode.toUpperCase()}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 text-[9.5px] sm:text-[10px] uppercase tracking-[0.05em] shrink-0">
          {canPublishCache && (
            <div
              role="group"
              aria-label="Live site display currency"
              className="inline-flex items-center border border-[#171717] bg-[#ECEDE7] text-[9px] sm:text-[9.5px]"
            >
              <button
                type="button"
                disabled={switchingCurrency}
                onClick={() => handleQuickCurrencySwitch("usd")}
                className={`px-2 py-1 transition-colors cursor-pointer ${
                  activeCurrency === "usd"
                    ? "bg-[#171717] text-[#ECEDE7] font-bold"
                    : "text-[#171717]/65 hover:text-[#171717]"
                }`}
              >
                USD
              </button>
              <button
                type="button"
                disabled={switchingCurrency}
                onClick={() => handleQuickCurrencySwitch("tzs")}
                className={`px-2 py-1 border-l border-[#171717] transition-colors cursor-pointer ${
                  activeCurrency === "tzs"
                    ? "bg-[#171717] text-[#ECEDE7] font-bold"
                    : "text-[#171717]/65 hover:text-[#171717]"
                }`}
              >
                TZS
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={reloadAll}
            disabled={refreshing}
            className="hidden sm:inline-block px-2.5 py-1.5 border border-[#171717]/40 hover:border-[#171717] whitespace-nowrap cursor-pointer"
          >
            {refreshing ? "Syncing..." : "Refresh"}
          </button>
          {canPublishCache && (
            <button
              type="button"
              onClick={handleRevalidate}
              className="hidden lg:inline-block px-2.5 py-1.5 border border-[#171717]/40 hover:border-[#171717] whitespace-nowrap cursor-pointer"
            >
              Publish Cache
            </button>
          )}
          <Link
            href="/"
            target="_blank"
            className="px-2 sm:px-2.5 py-1.5 border border-[#171717] bg-[#171717] text-[#ECEDE7] hover:opacity-85 whitespace-nowrap"
          >
            Live ↗
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="px-2 sm:px-2.5 py-1.5 border border-[#171717]/40 hover:bg-[#D93829] hover:text-[#ECEDE7] hover:border-[#D93829] whitespace-nowrap cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </header>

      {/* Mobile Compact Section Indicator Bar (< lg) */}
      <div className="lg:hidden border-b border-[#171717]/25 bg-[#E7E8E1] px-3 py-2 flex items-center justify-between gap-2 font-mono text-[10px]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[#171717]/50 uppercase">Section:</span>
          <span className="font-bold truncate">{activeSectionLabel}</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="px-1.5 py-0.5 bg-[#171717] text-[#ECEDE7] text-[8.5px] uppercase">
            {roleMeta.shortLabel}
          </span>
          <span
            className={`px-1.5 py-0.5 text-[8.5px] uppercase border ${
              data.appMode === "live"
                ? "border-[#4C9A4A] text-[#4C9A4A]"
                : "border-[#171717]/35 text-[#171717]/65"
            }`}
          >
            {data.appMode}
          </span>
        </div>
      </div>

      {/* Mobile Slide-Over Sidebar Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation menu"
        >
          <div
            className="fixed inset-0 bg-[#171717]/45 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-[280px] max-w-[85vw] h-full bg-[#E7E8E1] border-r border-[#171717] flex flex-col">
            <div className="h-[52px] px-4 border-b border-[#171717] flex items-center justify-between font-mono shrink-0">
              <span className="font-display text-[14px] tracking-[0.12em] uppercase">
                NAVIGATION
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="w-8 h-8 flex items-center justify-center text-[20px] leading-none cursor-pointer"
              >
                ×
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">{renderSidebarContent()}</div>
          </aside>
        </div>
      )}

      {/* Main Split: Desktop Sidebar + Active Module */}
      <div className="flex-1 flex flex-col lg:flex-row min-w-0">
        <aside className="hidden lg:block w-[250px] shrink-0 border-r border-[#171717] p-4 bg-[#E7E8E1]">
          {renderSidebarContent()}
        </aside>

        {/* Active Role-Guarded Module Workspace */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 md:p-8 max-w-[1320px] overflow-x-hidden">
          {activeTab === "overview" && (
            <DashboardOverviewPanel
              data={data}
              onNavigate={(tab) => navigateSafe(tab as AdminSectionId)}
            />
          )}
          {activeTab === "analytics" && canAccessSection(data.role, "analytics") && (
            <VisitorAnalyticsPanel />
          )}
          {activeTab === "bookings" && canAccessSection(data.role, "bookings") && (
            <BookingsPanel data={data} onReload={reloadAll} notify={notify} />
          )}
          {activeTab === "inquiries" && canAccessSection(data.role, "inquiries") && (
            <InquiriesPanel data={data} onReload={reloadAll} notify={notify} />
          )}
          {activeTab === "calendar" && canAccessSection(data.role, "calendar") && (
            <CalendarPanel data={data} onReload={reloadAll} notify={notify} />
          )}
          {activeTab === "promotions" && canAccessSection(data.role, "promotions") && (
            <PromotionsPanel data={data} onReload={reloadAll} notify={notify} />
          )}
          {activeTab === "reviews" && canAccessSection(data.role, "reviews") && (
            <ReviewsPanel data={data} onReload={reloadAll} notify={notify} />
          )}
          {activeTab.startsWith("cms-") && canAccessSection(data.role, activeTab) && (
            <CmsStudio
              section={
                activeTab as
                  | "cms-identity"
                  | "cms-story"
                  | "cms-host"
                  | "cms-spaces"
                  | "cms-amenities"
                  | "cms-gallery"
                  | "cms-location"
                  | "cms-rates"
              }
              data={data}
              onReload={reloadAll}
              notify={notify}
            />
          )}
          {activeTab === "users" && canAccessSection(data.role, "users") && (
            <TeamRolesPanel data={data} onReload={reloadAll} notify={notify} />
          )}
          {activeTab === "account" && (
            <div className="max-w-lg border border-[#171717] p-5 sm:p-6 space-y-5 font-mono">
              <div className="border-b border-[#171717]/20 pb-3">
                <p className="text-[9.5px] uppercase tracking-[0.08em] text-[#171717]/55">
                  ACCOUNT SECURITY
                </p>
                <h2 className="nr-h2 text-[19px] sm:text-[20px]">CHANGE PASSWORD</h2>
              </div>
              <p className="text-[11px] text-[#171717]/75">
                Signed in as <strong>{data.adminEmail}</strong> ({roleMeta.label}).
              </p>
              <form onSubmit={handlePasswordChange} className="space-y-4">
                <div>
                  <label className="block text-[9.5px] uppercase text-[#171717]/60 mb-1">
                    New Password (min 8 chars)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new strong password"
                    className="nr-input"
                  />
                </div>
                <button
                  type="submit"
                  disabled={pwdBusy}
                  className="nr-pill nr-pill-dark !py-2 !px-5 !text-[10px] cursor-pointer"
                >
                  <span className="nr-pill-dot" />
                  <span>{pwdBusy ? "UPDATING..." : "UPDATE PASSWORD"}</span>
                </button>
              </form>
            </div>
          )}
        </main>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:bottom-5 z-50 px-4 py-3 border font-mono text-[11px] shadow-lg ${
            toast.tone === "err"
              ? "bg-[#D93829] text-[#ECEDE7] border-[#D93829]"
              : "bg-[#171717] text-[#ECEDE7] border-[#171717]"
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  )
}
