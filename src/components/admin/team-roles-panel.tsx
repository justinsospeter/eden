"use client"

import React, { useState } from "react"
import { ADMIN_ROLES, type AdminRole } from "@/lib/auth/roles"
import type { AdminPayload, AdminUserRow } from "./types"

type NotifyFn = (msg: string, tone?: "ok" | "err") => void

export function TeamRolesPanel({
  data,
  onReload,
  notify,
}: {
  data: AdminPayload
  onReload: () => Promise<void>
  notify: NotifyFn
}) {
  const [email, setEmail] = useState("")
  const [fullName, setFullName] = useState("")
  const [role, setRole] = useState<AdminRole>("manager")
  const [customPassword, setCustomPassword] = useState("")
  const [isTemporary, setIsTemporary] = useState(false)
  const [inviting, setInviting] = useState(false)
  const [createdCreds, setCreatedCreds] = useState<{
    email: string
    temporaryPassword: string
    role: AdminRole
  } | null>(null)

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    setInviting(true)
    setCreatedCreds(null)
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          full_name: fullName.trim(),
          role,
          password: customPassword.trim() || undefined,
          is_temporary: isTemporary,
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        notify(json.error || "We couldn't invite this team member. Please try again.", "err")
      } else {
        setCreatedCreds(json.credentials)
        notify(`Invited ${json.credentials.email} with role ${json.credentials.role.toUpperCase()}.`)
        setEmail("")
        setFullName("")
        setCustomPassword("")
        setIsTemporary(false)
        await onReload()
      }
    } finally {
      setInviting(false)
    }
  }

  const updateUser = async (user: AdminUserRow, patch: { role?: AdminRole; status?: string }) => {
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: user.id, ...patch }),
    })
    const json = await res.json()
    if (!res.ok || !json.ok) {
      notify(json.error || "Update failed.", "err")
    } else {
      notify(
        patch.status === "revoked"
          ? `Revoked access & terminated active sessions for ${user.email}.`
          : `Updated ${user.email} to ${String(patch.role || user.role).toUpperCase()}.`
      )
      await onReload()
    }
  }

  const removeUser = async (user: AdminUserRow) => {
    if (!confirm(`Permanently remove ${user.email} and terminate any active sessions?`)) return
    const res = await fetch(`/api/admin/users?id=${encodeURIComponent(user.id)}`, {
      method: "DELETE",
    })
    const json = await res.json()
    if (!res.ok || !json.ok) {
      notify(json.error || "Delete failed.", "err")
    } else {
      notify(`Removed ${user.email}.`)
      await onReload()
    }
  }

  return (
    <div className="space-y-6 font-mono">
      <div className="border-b border-[#171717] pb-3">
        <p className="text-[9.5px] uppercase tracking-[0.08em] text-[#171717]/55">
          OWNER ONLY · ROLE-BASED ACCESS CONTROL
        </p>
        <h2 className="nr-h2 text-[22px]">TEAM &amp; ROLE MANAGEMENT</h2>
      </div>

      {/* Invite New User Form */}
      <form onSubmit={handleInvite} className="border border-[#171717] p-5 bg-[#E5E6DF] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#171717]/20 pb-2">
          <h3 className="nr-h2 text-[16px]">INVITE TEAM MEMBER</h3>
          <span className="text-[10px] text-[#171717]/65">
            Invited members only see and manage sections allowed for their role
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-[11px]">
          <div>
            <label className="block text-[9.5px] uppercase text-[#171717]/60">Email Address *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teammate@domain.com"
              className="nr-input"
            />
          </div>
          <div>
            <label className="block text-[9.5px] uppercase text-[#171717]/60">Full Name</label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Amina Hassan"
              className="nr-input"
            />
          </div>
          <div>
            <label className="block text-[9.5px] uppercase text-[#171717]/60">Assigned Role *</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as AdminRole)}
              className="nr-input bg-transparent"
            >
              {ADMIN_ROLES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[9.5px] uppercase text-[#171717]/60">
              Temporary Password (optional)
            </label>
            <input
              type="text"
              value={customPassword}
              onChange={(e) => setCustomPassword(e.target.value)}
              placeholder="Auto-generated if blank"
              className="nr-input"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-[10.5px] cursor-pointer">
            <input
              type="checkbox"
              checked={isTemporary}
              onChange={(e) => setIsTemporary(e.target.checked)}
              className="accent-[#171717]"
            />
            <span>Mark as Temporary Access Account</span>
          </label>

          <button
            type="submit"
            disabled={inviting}
            className="nr-pill nr-pill-dark !py-2 !px-5 !text-[10px] cursor-pointer disabled:opacity-45"
          >
            <span className="nr-pill-dot" />
            <span>{inviting ? "CREATING INVITE..." : "INVITE USER & ASSIGN ROLE"}</span>
          </button>
        </div>

        {/* Shareable Invite Credentials Banner */}
        {createdCreds && (
          <div className="border border-[#4C9A4A] bg-[#ECEDE7] p-4 space-y-2 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] uppercase tracking-[0.08em] text-[#4C9A4A] font-bold">
                ✓ User Invited &amp; Ready to Sign In ({createdCreds.role.toUpperCase()})
              </span>
              <button
                type="button"
                onClick={() => {
                  const loginUrl =
                    typeof window !== "undefined" ? `${window.location.origin}/admin` : "/admin"
                  navigator.clipboard?.writeText(
                    `Eden Host Console Invite\nURL: ${loginUrl}\nEmail: ${createdCreds.email}\nTemporary Password: ${createdCreds.temporaryPassword}\nRole: ${createdCreds.role.toUpperCase()}`
                  )
                  notify("Invite credentials copied to clipboard!")
                }}
                className="px-2.5 py-1 border border-[#171717] text-[9.5px] uppercase hover:bg-[#171717] hover:text-[#ECEDE7] cursor-pointer"
              >
                Copy Invite Details
              </button>
            </div>
            <p>
              Email: <strong>{createdCreds.email}</strong> · Temp Password:{" "}
              <code className="px-1.5 py-0.5 bg-[#171717] text-[#ECEDE7]">
                {createdCreds.temporaryPassword}
              </code>
            </p>
          </div>
        )}
      </form>

      {/* Active Team Directory */}
      <div className="border border-[#171717] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="nr-h2 text-[16px]">TEAM MEMBERS ({data.adminUsers.length})</h3>
        </div>

        <div className="space-y-2.5">
          {data.adminUsers.map((u) => {
            const isSelf = u.id === data.adminUserId
            return (
              <div
                key={u.id}
                className="border border-[#171717]/35 p-3.5 grid grid-cols-1 lg:grid-cols-12 gap-3 items-center text-[11px]"
              >
                <div className="lg:col-span-4 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-bold truncate">{u.full_name || u.email}</span>
                    {isSelf && (
                      <span className="px-1.5 py-0.5 bg-[#171717] text-[#ECEDE7] text-[8.5px] uppercase">
                        You
                      </span>
                    )}
                    {u.is_temporary && (
                      <span className="px-1.5 py-0.5 border border-[#4C9A4A] text-[#4C9A4A] text-[8.5px] uppercase">
                        Temporary
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-[#171717]/65 truncate">{u.email}</p>
                </div>

                <div className="lg:col-span-3 text-[10px] text-[#171717]/65">
                  <p>
                    Status:{" "}
                    <strong
                      className={
                        u.status === "revoked"
                          ? "text-[#D93829] uppercase"
                          : "text-[#4C9A4A] uppercase"
                      }
                    >
                      {u.status}
                    </strong>
                  </p>
                  <p>
                    Invited by: {u.invited_by || "system"}
                  </p>
                </div>

                <div className="lg:col-span-5 flex flex-wrap items-center lg:justify-end gap-2">
                  <select
                    aria-label={`Role for ${u.email}`}
                    disabled={isSelf}
                    value={u.role}
                    onChange={(e) =>
                      updateUser(u, { role: e.target.value as AdminRole, status: "active" })
                    }
                    className="w-full sm:w-auto max-w-full border border-[#171717] bg-[#ECEDE7] px-2.5 py-1 text-[10px] uppercase cursor-pointer disabled:opacity-50"
                  >
                    {ADMIN_ROLES.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.shortLabel} — {r.label}
                      </option>
                    ))}
                  </select>

                  {!isSelf && u.status !== "revoked" && (
                    <button
                      type="button"
                      onClick={() => updateUser(u, { status: "revoked" })}
                      className="px-2.5 py-1 border border-[#171717]/40 text-[9.5px] uppercase hover:bg-[#171717] hover:text-[#ECEDE7] cursor-pointer"
                    >
                      Revoke
                    </button>
                  )}

                  {!isSelf && u.status === "revoked" && (
                    <button
                      type="button"
                      onClick={() => updateUser(u, { role: u.role, status: "active" })}
                      className="px-2.5 py-1 border border-[#4C9A4A] text-[#4C9A4A] text-[9.5px] uppercase hover:bg-[#4C9A4A] hover:text-[#ECEDE7] cursor-pointer"
                    >
                      Restore
                    </button>
                  )}

                  {!isSelf && (
                    <button
                      type="button"
                      onClick={() => removeUser(u)}
                      className="px-2.5 py-1 border border-[#D93829]/60 text-[#D93829] text-[9.5px] uppercase hover:bg-[#D93829] hover:text-[#ECEDE7] cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Role Permissions Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-[10.5px]">
        {ADMIN_ROLES.map((r) => (
          <div key={r.id} className="border border-[#171717] p-4 space-y-2.5">
            <div className="border-b border-[#171717]/20 pb-2">
              <span className="px-1.5 py-0.5 bg-[#171717] text-[#ECEDE7] text-[9px] uppercase">
                {r.shortLabel}
              </span>
              <h4 className="font-display text-[13.5px] uppercase mt-1.5">{r.label}</h4>
            </div>
            <p className="text-[#171717]/70 leading-relaxed">{r.description}</p>
            <ul className="space-y-1 pt-1">
              {r.permissions.map((perm) => (
                <li key={perm} className="flex items-start gap-1.5 text-[10px]">
                  <span className="mt-[4px] w-1 h-1 rounded-full bg-[#171717] shrink-0" />
                  <span>{perm}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}
