"use client"

import React, { useRef, useState } from "react"

export function MediaUploadInput({
  label,
  value,
  onChange,
  folder = "villa",
  aspectClass = "w-20 h-20",
  objectTop = false,
}: {
  label: string
  value: string
  onChange: (url: string) => void
  folder?: string
  aspectClass?: string
  objectTop?: boolean
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    setErr(null)
    try {
      const fd = new FormData()
      fd.append("file", file)
      fd.append("folder", folder)
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        setErr(json.error || "We couldn't upload that photo. Please try again.")
      } else {
        onChange(json.url)
      }
    } catch {
      setErr("Unable to upload right now. Please check your connection.")
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  return (
    <div className="space-y-1.5 font-mono">
      <label className="block text-[10px] uppercase tracking-[0.08em] text-[#171717]/60">
        {label}
      </label>
      <div className="flex flex-col sm:flex-row items-start gap-3">
        <div
          className={`${aspectClass} shrink-0 border border-[#171717] bg-[#E3E4DD] overflow-hidden relative`}
        >
          {value ? (
            <img
              src={value}
              alt={label}
              className={`w-full h-full object-cover ${
                objectTop ? "object-top" : "object-center"
              }`}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-[9px] text-[#171717]/40 uppercase">
              No Img
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0 space-y-2">
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="/images/eden/... or https://..."
            className="nr-input text-[11.5px]"
          />
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              onChange={handleFile}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="px-2.5 py-1 border border-[#171717] text-[10px] uppercase tracking-[0.06em] hover:bg-[#171717] hover:text-[#ECEDE7] transition-colors cursor-pointer disabled:opacity-45"
            >
              {uploading ? "Uploading photo..." : "Upload Photo ↑"}
            </button>
            {err && <span className="text-[10px] text-[#D93829]">{err}</span>}
          </div>
        </div>
      </div>
    </div>
  )
}
