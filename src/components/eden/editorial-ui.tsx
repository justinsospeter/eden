"use client"

import React, { useState } from "react"

export function CircularStamp({
  text = "Hosted with care · Book direct · ",
  size = 86,
  className = "",
}: {
  text?: string
  size?: number
  className?: string
}) {
  return (
    <div
      aria-hidden="true"
      style={{ width: size, height: size }}
      className={`pointer-events-none select-none ${className}`}
    >
      <svg viewBox="0 0 120 120" className="w-full h-full nr-spin-slow">
        <defs>
          <path
            id="eden-stamp-circle"
            d="M 60, 60 m -42, 0 a 42,42 0 1,1 84,0 a 42,42 0 1,1 -84,0"
          />
        </defs>
        <text
          fill="#171717"
          fontSize="10.2"
          fontFamily="var(--font-mono-nr)"
          letterSpacing="1.5"
        >
          <textPath href="#eden-stamp-circle" startOffset="0%">
            {text}
          </textPath>
        </text>
      </svg>
    </div>
  )
}

export function PillButton({
  children,
  variant = "outline",
  onClick,
  type = "button",
  disabled = false,
  className = "",
}: {
  children: React.ReactNode
  variant?: "outline" | "dark" | "light"
  onClick?: () => void
  type?: "button" | "submit"
  disabled?: boolean
  className?: string
}) {
  const variantClass =
    variant === "dark"
      ? "nr-pill-dark"
      : variant === "light"
        ? "nr-pill-light"
        : "nr-pill-outline"

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`nr-pill ${variantClass} cursor-pointer disabled:opacity-45 ${className}`}
    >
      <span aria-hidden className="nr-pill-dot" />
      <span>{children}</span>
    </button>
  )
}

export function EditorialAccordion({
  items,
  defaultOpenIndex = 0,
}: {
  items: { title: string; content: React.ReactNode }[]
  defaultOpenIndex?: number | null
}) {
  const [openIdx, setOpenIdx] = useState<number | null>(defaultOpenIndex)

  return (
    <div className="border-t border-[#171717]">
      {items.map((item, idx) => {
        const isOpen = openIdx === idx
        return (
          <div key={item.title} className="border-b border-[#171717]">
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? null : idx)}
              aria-expanded={isOpen}
              className="w-full py-4 flex items-center justify-between gap-4 text-left cursor-pointer group"
            >
              <span className="font-display text-[13px] md:text-[14px] uppercase tracking-[0.02em] text-[#171717] group-hover:translate-x-0.5 transition-transform">
                {item.title}
              </span>
              <span
                aria-hidden
                className="font-mono text-[15px] leading-none text-[#171717] shrink-0"
              >
                {isOpen ? "−" : "+"}
              </span>
            </button>
            {isOpen && (
              <div className="pb-5 pr-4 font-mono text-[12.5px] leading-[1.7] text-[#171717]/80">
                {item.content}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
