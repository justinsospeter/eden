"use client"

import React, { useEffect, useState } from "react"
import type {
  NearbyCategory,
  PublishedSections,
  SpaceCategory,
} from "@/lib/data/property"
import { DEFAULT_PUBLISHED_SECTIONS } from "@/lib/data/property"
import {
  resolveTzsAmount,
  sanitizeExchangeRate,
  tzsToUsd,
  usdToTzs,
  type PriceDisplayMode,
} from "@/lib/pricing/currency"
import type { AdminPayload, AdminPropertyRow, GalleryRow, NearbyRow } from "./types"
import { MediaUploadInput } from "./media-input"

type NotifyFn = (msg: string, tone?: "ok" | "err") => void

const SECTION_META: { key: keyof PublishedSections; label: string; hint: string }[] = [
  { key: "overview", label: "Overview & Story", hint: "Architectural description & highlights" },
  { key: "host", label: "Host Profile & Bio", hint: "Personal host portrait, bio & quote" },
  { key: "spaces", label: "Spaces Tab", hint: "Suites & sleeping arrangements" },
  { key: "amenities", label: "Amenities Tab", hint: "Amenities checklist & showcase photos" },
  { key: "gallery", label: "Gallery Tab", hint: "Full photograph archive" },
  { key: "location", label: "Map Tab", hint: "Neighborhood map & travel times" },
  { key: "nearby", label: "What's Near Tab", hint: "Local guide & interactive pins" },
  { key: "rates", label: "Rates & FAQ Tab", hint: "Seasonal rates, house rules & FAQ" },
  { key: "reviews", label: "Reviews Tab", hint: "Guest rating & verified reviews" },
]

const SPACE_CATEGORIES: SpaceCategory[] = [
  "Exterior & Pool",
  "Living & Dining",
  "Bedrooms",
  "Bath & Wellness",
  "Workspace & Details",
]

const NEARBY_CATEGORIES: NearbyCategory[] = [
  "Dining & Coffee",
  "Beaches & Nature",
  "Culture & Markets",
  "Wellness & Nightlife",
]

export function CmsStudio({
  section,
  data,
  onReload,
  notify,
}: {
  section:
    | "cms-identity"
    | "cms-story"
    | "cms-host"
    | "cms-spaces"
    | "cms-amenities"
    | "cms-gallery"
    | "cms-location"
    | "cms-rates"
  data: AdminPayload
  onReload: () => Promise<void>
  notify: NotifyFn
}) {
  const [draft, setDraft] = useState<AdminPropertyRow>(data.property)
  const [saving, setSaving] = useState(false)

  // Gallery new photo form
  const [newPhoto, setNewPhoto] = useState({
    url: "",
    alt: "",
    caption: "",
    space_category: "Exterior & Pool" as SpaceCategory,
    is_hero: false,
  })

  // Nearby new place form
  const [newPlace, setNewPlace] = useState({
    name: "",
    category: "Dining & Coffee" as NearbyCategory,
    travel_time: "5 min",
    travel_mode: "walk" as "walk" | "drive" | "boat",
    latitude: data.property.latitude,
    longitude: data.property.longitude,
    host_tip: "",
  })

  useEffect(() => {
    setDraft(data.property)
  }, [data.property])

  const sections: PublishedSections = {
    ...DEFAULT_PUBLISHED_SECTIONS,
    ...(draft.published_sections || {}),
  }

  const toggleSectionVisibility = async (
    key: keyof PublishedSections,
    label: string
  ) => {
    const nextSections: PublishedSections = {
      ...sections,
      [key]: !sections[key],
    }
    setDraft({ ...draft, published_sections: nextSections })
    await savePropertyPatch(
      { published_sections: nextSections },
      `${label} (${nextSections[key] ? "Published" : "Unpublished"})`
    )
  }

  const renderSectionToggle = (key: keyof PublishedSections, label: string) => {
    const isPub = sections[key]
    return (
      <button
        type="button"
        disabled={saving}
        onClick={() => toggleSectionVisibility(key, label)}
        className={`px-3 py-1.5 text-[10px] uppercase tracking-[0.06em] border transition-colors cursor-pointer disabled:opacity-45 ${
          isPub
            ? "bg-[#4C9A4A] text-[#ECEDE7] border-[#4C9A4A] hover:opacity-85"
            : "bg-transparent text-[#171717]/70 border-[#171717]/40 hover:border-[#171717]"
        }`}
      >
        {isPub ? "● Published on Site" : "○ Unpublished (Hidden)"}
      </button>
    )
  }

  const savePropertyPatch = async (patch: Partial<AdminPropertyRow>, label: string) => {
    setSaving(true)
    try {
      const res = await fetch("/api/admin/property", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: data.property.id, patch }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        notify(json.error || `We couldn't save ${label} right now. Please try again.`, "err")
      } else {
        notify(`${label} saved and updated on your live website.`)
        await onReload()
      }
    } finally {
      setSaving(false)
    }
  }

  /* =========================================================================
     CMS 1: IDENTITY, HERO, SPECS & BOOKING SETTINGS
     ========================================================================= */
  if (section === "cms-identity") {
    return (
      <div className="space-y-6 font-mono">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#171717] pb-3">
          <div>
            <p className="text-[9.5px] uppercase tracking-[0.08em] text-[#171717]/55">
              CMS / HOME &amp; SITE SETTINGS
            </p>
            <h2 className="nr-h2 text-[22px]">IDENTITY, HERO &amp; PRICING RULES</h2>
          </div>
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-2 text-[10.5px] uppercase cursor-pointer">
              <input
                type="checkbox"
                checked={draft.is_published}
                onChange={(e) => setDraft({ ...draft, is_published: e.target.checked })}
                className="accent-[#171717]"
              />
              <span>Listing Published</span>
            </label>
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                savePropertyPatch(
                  {
                    name: draft.name,
                    tagline: draft.tagline,
                    home_eyebrow: draft.home_eyebrow,
                    home_intro: draft.home_intro,
                    stamp_text: draft.stamp_text,
                    location_label: draft.location_label,
                    city: draft.city,
                    country: draft.country,
                    latitude: Number(draft.latitude),
                    longitude: Number(draft.longitude),
                    nightly_rate_usd: Number(draft.nightly_rate_usd),
                    nightly_rate_tzs:
                      draft.auto_convert_currency !== false
                        ? usdToTzs(draft.nightly_rate_usd, sanitizeExchangeRate(draft.usd_to_tzs_rate))
                        : resolveTzsAmount(
                            draft.nightly_rate_usd,
                            draft.nightly_rate_tzs,
                            sanitizeExchangeRate(draft.usd_to_tzs_rate),
                            false
                          ),
                    cleaning_fee_usd: Number(draft.cleaning_fee_usd),
                    cleaning_fee_tzs:
                      draft.auto_convert_currency !== false
                        ? usdToTzs(draft.cleaning_fee_usd, sanitizeExchangeRate(draft.usd_to_tzs_rate))
                        : resolveTzsAmount(
                            draft.cleaning_fee_usd,
                            draft.cleaning_fee_tzs,
                            sanitizeExchangeRate(draft.usd_to_tzs_rate),
                            false
                          ),
                    direct_discount_pct: Number(draft.direct_discount_pct),
                    weekly_discount_pct: Number(draft.weekly_discount_pct),
                    free_transfer_min_nights: Number(draft.free_transfer_min_nights),
                    max_guests: Number(draft.max_guests),
                    bedrooms: Number(draft.bedrooms),
                    beds: Number(draft.beds),
                    bathrooms: Number(draft.bathrooms),
                    wifi_mbps: Number(draft.wifi_mbps),
                    area_sqm: Number(draft.area_sqm),
                    check_in_time: draft.check_in_time,
                    check_out_time: draft.check_out_time,
                    min_nights: Number(draft.min_nights),
                    airbnb_url: draft.airbnb_url,
                    whatsapp_number: draft.whatsapp_number,
                    host_email: draft.host_email,
                    hero_bw_image: draft.hero_bw_image,
                    hero_main_image: draft.hero_main_image,
                    footer_note: draft.footer_note,
                    is_published: draft.is_published,
                  },
                  "Identity & Hero"
                )
              }
              className="nr-pill nr-pill-dark !py-2 !px-5 !text-[10px] cursor-pointer disabled:opacity-45"
            >
              <span className="nr-pill-dot" />
              <span>{saving ? "PUBLISHING..." : "SAVE & PUBLISH"}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Core Identity */}
          <div className="border border-[#171717] p-5 space-y-4">
            <h3 className="nr-h2 text-[15px]">HERO &amp; BRAND COPY</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Brand / Villa Name</label>
                <input
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className="nr-input"
                />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Circular Stamp Text</label>
                <input
                  value={draft.stamp_text}
                  onChange={(e) => setDraft({ ...draft, stamp_text: e.target.value })}
                  className="nr-input"
                />
              </div>
            </div>
            <div>
              <label className="block text-[9.5px] uppercase text-[#171717]/60">Main Hero Headline</label>
              <input
                value={draft.tagline}
                onChange={(e) => setDraft({ ...draft, tagline: e.target.value })}
                className="nr-input"
              />
            </div>
            <div>
              <label className="block text-[9.5px] uppercase text-[#171717]/60">Hero Eyebrow Line</label>
              <input
                value={draft.home_eyebrow}
                onChange={(e) => setDraft({ ...draft, home_eyebrow: e.target.value })}
                className="nr-input"
              />
            </div>
            <div>
              <label className="block text-[9.5px] uppercase text-[#171717]/60">Hero Short Intro Paragraph</label>
              <textarea
                rows={3}
                value={draft.home_intro}
                onChange={(e) => setDraft({ ...draft, home_intro: e.target.value })}
                className="nr-input resize-none"
              />
            </div>
            <div>
              <label className="block text-[9.5px] uppercase text-[#171717]/60">Footer Status Line</label>
              <input
                value={draft.footer_note}
                onChange={(e) => setDraft({ ...draft, footer_note: e.target.value })}
                className="nr-input"
              />
            </div>
          </div>

          {/* Hero Photos */}
          <div className="border border-[#171717] p-5 space-y-5">
            <h3 className="nr-h2 text-[15px]">PRIMARY HERO PHOTOGRAPHY</h3>
            <MediaUploadInput
              label="Left Full-Height Architectural Hero (B&W / Monochrome)"
              value={draft.hero_bw_image}
              onChange={(url) => setDraft({ ...draft, hero_bw_image: url })}
              folder="hero"
              aspectClass="w-24 h-28"
            />
            <MediaUploadInput
              label="Center Square Hero Inset (Courtyard / Plunge Pool)"
              value={draft.hero_main_image}
              onChange={(url) => setDraft({ ...draft, hero_main_image: url })}
              folder="hero"
              aspectClass="w-24 h-24"
            />
          </div>

          {/* Specs & Location */}
          <div className="border border-[#171717] p-5 space-y-4">
            <h3 className="nr-h2 text-[15px]">PROPERTY SPECS &amp; LOCATION</h3>
            <div>
              <label className="block text-[9.5px] uppercase text-[#171717]/60">Location Badge</label>
              <input
                value={draft.location_label}
                onChange={(e) => setDraft({ ...draft, location_label: e.target.value })}
                className="nr-input"
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">City</label>
                <input value={draft.city} onChange={(e) => setDraft({ ...draft, city: e.target.value })} className="nr-input" />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Country</label>
                <input value={draft.country} onChange={(e) => setDraft({ ...draft, country: e.target.value })} className="nr-input" />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Latitude</label>
                <input type="number" step="0.0001" value={draft.latitude} onChange={(e) => setDraft({ ...draft, latitude: Number(e.target.value) })} className="nr-input" />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Longitude</label>
                <input type="number" step="0.0001" value={draft.longitude} onChange={(e) => setDraft({ ...draft, longitude: Number(e.target.value) })} className="nr-input" />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Max Guests</label>
                <input type="number" value={draft.max_guests} onChange={(e) => setDraft({ ...draft, max_guests: Number(e.target.value) })} className="nr-input" />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Bedrooms</label>
                <input type="number" value={draft.bedrooms} onChange={(e) => setDraft({ ...draft, bedrooms: Number(e.target.value) })} className="nr-input" />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Beds</label>
                <input type="number" value={draft.beds} onChange={(e) => setDraft({ ...draft, beds: Number(e.target.value) })} className="nr-input" />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Baths</label>
                <input type="number" step="0.5" value={draft.bathrooms} onChange={(e) => setDraft({ ...draft, bathrooms: Number(e.target.value) })} className="nr-input" />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Area (m²)</label>
                <input type="number" value={draft.area_sqm} onChange={(e) => setDraft({ ...draft, area_sqm: Number(e.target.value) })} className="nr-input" />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Wi-Fi Mbps</label>
                <input type="number" value={draft.wifi_mbps} onChange={(e) => setDraft({ ...draft, wifi_mbps: Number(e.target.value) })} className="nr-input" />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Check-in</label>
                <input value={draft.check_in_time} onChange={(e) => setDraft({ ...draft, check_in_time: e.target.value })} className="nr-input" />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Check-out</label>
                <input value={draft.check_out_time} onChange={(e) => setDraft({ ...draft, check_out_time: e.target.value })} className="nr-input" />
              </div>
            </div>
          </div>

          {/* Pricing & External Links */}
          <div className="border border-[#171717] p-5 space-y-4">
            <h3 className="nr-h2 text-[15px]">BOOKING RULES &amp; CHANNELS</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Base Nightly ($)</label>
                <input type="number" value={draft.nightly_rate_usd} onChange={(e) => setDraft({ ...draft, nightly_rate_usd: Number(e.target.value) })} className="nr-input" />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Cleaning Fee ($)</label>
                <input type="number" value={draft.cleaning_fee_usd} onChange={(e) => setDraft({ ...draft, cleaning_fee_usd: Number(e.target.value) })} className="nr-input" />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Min Nights</label>
                <input type="number" min={1} value={draft.min_nights} onChange={(e) => setDraft({ ...draft, min_nights: Number(e.target.value) })} className="nr-input" />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Direct Savings %</label>
                <input type="number" value={draft.direct_discount_pct} onChange={(e) => setDraft({ ...draft, direct_discount_pct: Number(e.target.value) })} className="nr-input" />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Weekly Disc. %</label>
                <input type="number" value={draft.weekly_discount_pct} onChange={(e) => setDraft({ ...draft, weekly_discount_pct: Number(e.target.value) })} className="nr-input" />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Free Transfer Nts</label>
                <input type="number" value={draft.free_transfer_min_nights} onChange={(e) => setDraft({ ...draft, free_transfer_min_nights: Number(e.target.value) })} className="nr-input" />
              </div>
            </div>
            <div>
              <label className="block text-[9.5px] uppercase text-[#171717]/60">Airbnb Listing URL</label>
              <input value={draft.airbnb_url || ""} onChange={(e) => setDraft({ ...draft, airbnb_url: e.target.value })} className="nr-input" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">WhatsApp (digits)</label>
                <input value={draft.whatsapp_number} onChange={(e) => setDraft({ ...draft, whatsapp_number: e.target.value })} className="nr-input" />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Host Email</label>
                <input value={draft.host_email} onChange={(e) => setDraft({ ...draft, host_email: e.target.value })} className="nr-input" />
              </div>
            </div>
          </div>
          <div className="border border-[#171717] p-5 space-y-4 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="nr-h2 text-[15px]">WEBSITE SECTIONS &amp; TABS VISIBILITY</h3>
                <p className="text-[10.5px] text-[#171717]/65">
                  Publish or unpublish any section or tab on the live website instantly.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-[11px]">
              {SECTION_META.map((item) => {
                const isPub = sections[item.key]
                return (
                  <div
                    key={item.key}
                    className="border border-[#171717]/35 p-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-bold truncate">{item.label}</p>
                      <p className="text-[9.5px] text-[#171717]/60 truncate">{item.hint}</p>
                    </div>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => toggleSectionVisibility(item.key, item.label)}
                      className={`px-2.5 py-1 text-[9.5px] uppercase border shrink-0 cursor-pointer ${
                        isPub
                          ? "bg-[#4C9A4A] text-[#ECEDE7] border-[#4C9A4A]"
                          : "border-[#171717]/40 text-[#171717]/65 hover:border-[#171717]"
                      }`}
                    >
                      {isPub ? "Published" : "Hidden"}
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    )
  }

  /* =========================================================================
     CMS 2: SEO METADATA, ARCHITECTURAL STORY & HIGHLIGHTS
     ========================================================================= */
  if (section === "cms-story") {
    return (
      <div className="space-y-6 font-mono">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#171717] pb-3">
          <div>
            <p className="text-[9.5px] uppercase tracking-[0.08em] text-[#171717]/55">
              CMS / SEARCH ENGINE OPTIMIZATION &amp; OVERVIEW TAB
            </p>
            <h2 className="nr-h2 text-[22px]">SEO, EDITORIAL STORY &amp; HIGHLIGHTS</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {renderSectionToggle("overview", "Overview & Story")}
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                savePropertyPatch(
                  {
                    seo_title: draft.seo_title,
                    seo_description: draft.seo_description,
                    seo_keywords: draft.seo_keywords,
                    overview_heading: draft.overview_heading,
                    editorial_intro: draft.editorial_intro,
                    editorial_story: draft.editorial_story,
                    highlights: draft.highlights,
                  },
                  "SEO & Editorial Story"
                )
              }
              className="nr-pill nr-pill-dark !py-2 !px-5 !text-[10px] cursor-pointer"
            >
              <span className="nr-pill-dot" />
              <span>{saving ? "PUBLISHING..." : "SAVE & PUBLISH"}</span>
            </button>
          </div>
        </div>

        {/* SEO Meta Block */}
        <div className="border border-[#171717] p-5 space-y-4">
          <h3 className="nr-h2 text-[15px]">GOOGLE SEARCH &amp; OPENGRAPH SEO</h3>
          <div>
            <label className="block text-[9.5px] uppercase text-[#171717]/60">
              SEO Page Title ({draft.seo_title.length} chars)
            </label>
            <input
              value={draft.seo_title}
              onChange={(e) => setDraft({ ...draft, seo_title: e.target.value })}
              className="nr-input"
            />
          </div>
          <div>
            <label className="block text-[9.5px] uppercase text-[#171717]/60">
              SEO Meta Description ({draft.seo_description.length} chars)
            </label>
            <textarea
              rows={3}
              value={draft.seo_description}
              onChange={(e) => setDraft({ ...draft, seo_description: e.target.value })}
              className="nr-input resize-none"
            />
          </div>
          <div>
            <label className="block text-[9.5px] uppercase text-[#171717]/60">
              SEO Keywords (comma separated)
            </label>
            <input
              value={(draft.seo_keywords || []).join(", ")}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  seo_keywords: e.target.value
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
              className="nr-input"
            />
          </div>
        </div>

        {/* Story Paragraphs */}
        <div className="border border-[#171717] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="nr-h2 text-[15px]">OVERVIEW TAB HEADING &amp; STORY PARAGRAPHS</h3>
            <button
              type="button"
              onClick={() =>
                setDraft({ ...draft, editorial_story: [...draft.editorial_story, ""] })
              }
              className="px-3 py-1 border border-[#171717] text-[10px] uppercase hover:bg-[#171717] hover:text-[#ECEDE7] cursor-pointer"
            >
              + Add Paragraph
            </button>
          </div>
          <div>
            <label className="block text-[9.5px] uppercase text-[#171717]/60">Overview Section Heading</label>
            <input
              value={draft.overview_heading}
              onChange={(e) => setDraft({ ...draft, overview_heading: e.target.value })}
              className="nr-input"
            />
          </div>
          {draft.editorial_story.map((para, idx) => (
            <div key={idx} className="space-y-1">
              <div className="flex items-center justify-between text-[9.5px] uppercase text-[#171717]/55">
                <span>Paragraph {idx + 1}</span>
                {draft.editorial_story.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        editorial_story: draft.editorial_story.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-[#D93829] hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
              <textarea
                rows={3}
                value={para}
                onChange={(e) => {
                  const next = [...draft.editorial_story]
                  next[idx] = e.target.value
                  setDraft({ ...draft, editorial_story: next })
                }}
                className="nr-input resize-none"
              />
            </div>
          ))}
        </div>

        {/* 4 Highlight Cards */}
        <div className="border border-[#171717] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="nr-h2 text-[15px]">PROPERTY HIGHLIGHT CARDS (OVERVIEW TAB)</h3>
            <button
              type="button"
              onClick={() =>
                setDraft({
                  ...draft,
                  highlights: [...draft.highlights, { label: "Feature", value: "Highlight", detail: "" }],
                })
              }
              className="px-3 py-1 border border-[#171717] text-[10px] uppercase hover:bg-[#171717] hover:text-[#ECEDE7] cursor-pointer"
            >
              + Add Highlight
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {draft.highlights.map((h, idx) => (
              <div key={idx} className="border border-[#171717]/35 p-3.5 space-y-2">
                <div className="flex justify-between text-[9.5px] uppercase text-[#171717]/50">
                  <span>Card 0{idx + 1}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        highlights: draft.highlights.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-[#D93829] hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
                <input
                  value={h.label}
                  onChange={(e) => {
                    const next = [...draft.highlights]
                    next[idx] = { ...next[idx], label: e.target.value }
                    setDraft({ ...draft, highlights: next })
                  }}
                  placeholder="Eyebrow label"
                  className="nr-input text-[11px]"
                />
                <input
                  value={h.value}
                  onChange={(e) => {
                    const next = [...draft.highlights]
                    next[idx] = { ...next[idx], value: e.target.value }
                    setDraft({ ...draft, highlights: next })
                  }}
                  placeholder="Bold headline"
                  className="nr-input font-bold"
                />
                <textarea
                  rows={2}
                  value={h.detail}
                  onChange={(e) => {
                    const next = [...draft.highlights]
                    next[idx] = { ...next[idx], detail: e.target.value }
                    setDraft({ ...draft, highlights: next })
                  }}
                  placeholder="Short detail"
                  className="nr-input resize-none text-[11px]"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  /* =========================================================================
     CMS 3: PERSONAL HOST PROFILE
     ========================================================================= */
  if (section === "cms-host") {
    return (
      <div className="space-y-6 font-mono">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#171717] pb-3">
          <div>
            <p className="text-[9.5px] uppercase tracking-[0.08em] text-[#171717]/55">
              CMS / PERSONAL HOST CARD
            </p>
            <h2 className="nr-h2 text-[22px]">HOST PROFILE &amp; BIO</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {renderSectionToggle("host", "Host Profile & Bio")}
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                savePropertyPatch(
                  {
                    host_name: draft.host_name,
                    host_role: draft.host_role,
                    host_superhost_since: draft.host_superhost_since,
                    host_response_time: draft.host_response_time,
                    host_languages: draft.host_languages,
                    host_avatar_url: draft.host_avatar_url,
                    host_bio: draft.host_bio,
                    host_note: draft.host_note,
                  },
                  "Host Profile"
                )
              }
              className="nr-pill nr-pill-dark !py-2 !px-5 !text-[10px] cursor-pointer"
            >
              <span className="nr-pill-dot" />
              <span>{saving ? "PUBLISHING..." : "SAVE & PUBLISH"}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 border border-[#171717] p-5 space-y-4">
            <MediaUploadInput
              label="Host Portrait Photograph"
              value={draft.host_avatar_url || ""}
              onChange={(url) => setDraft({ ...draft, host_avatar_url: url })}
              folder="host"
              aspectClass="w-24 h-32"
              objectTop
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Host Name</label>
                <input value={draft.host_name} onChange={(e) => setDraft({ ...draft, host_name: e.target.value })} className="nr-input" />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Superhost Since</label>
                <input value={draft.host_superhost_since} onChange={(e) => setDraft({ ...draft, host_superhost_since: e.target.value })} className="nr-input" />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Response Time</label>
                <input value={draft.host_response_time} onChange={(e) => setDraft({ ...draft, host_response_time: e.target.value })} className="nr-input" />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Languages (comma)</label>
                <input
                  value={(draft.host_languages || []).join(", ")}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      host_languages: e.target.value
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  className="nr-input"
                />
              </div>
            </div>
            <div>
              <label className="block text-[9.5px] uppercase text-[#171717]/60">Role / Title</label>
              <input value={draft.host_role} onChange={(e) => setDraft({ ...draft, host_role: e.target.value })} className="nr-input" />
            </div>
          </div>

          <div className="lg:col-span-7 border border-[#171717] p-5 space-y-4">
            <div>
              <label className="block text-[9.5px] uppercase text-[#171717]/60">Host Story / Bio</label>
              <textarea
                rows={5}
                value={draft.host_bio}
                onChange={(e) => setDraft({ ...draft, host_bio: e.target.value })}
                className="nr-input resize-none"
              />
            </div>
            <div>
              <label className="block text-[9.5px] uppercase text-[#171717]/60">Personal Host Quote (Italic)</label>
              <textarea
                rows={3}
                value={draft.host_note}
                onChange={(e) => setDraft({ ...draft, host_note: e.target.value })}
                className="nr-input resize-none"
              />
            </div>
          </div>
        </div>
      </div>
    )
  }

  /* =========================================================================
     CMS 4: SPACES & SLEEPING ARRANGEMENTS
     ========================================================================= */
  if (section === "cms-spaces") {
    return (
      <div className="space-y-6 font-mono">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#171717] pb-3">
          <div>
            <p className="text-[9.5px] uppercase tracking-[0.08em] text-[#171717]/55">
              CMS / SPACES TAB
            </p>
            <h2 className="nr-h2 text-[22px]">SPACES &amp; SUITES ({draft.spaces.length})</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {renderSectionToggle("spaces", "Spaces Tab")}
            <button
              type="button"
              onClick={() =>
                setDraft({
                  ...draft,
                  spaces: [
                    ...draft.spaces,
                    {
                      id: `space-${Date.now()}`,
                      name: `0${draft.spaces.length + 1} / NEW SPACE`,
                      subtitle: "Ground floor",
                      beds: "1 King Bed",
                      capacity: "2 Guests",
                      highlights: ["Highlight bullet 1"],
                      image: "/images/eden/living-room.jpg",
                      alt: "Eden space",
                    },
                  ],
                })
              }
              className="px-3 py-2 border border-[#171717] text-[10px] uppercase hover:bg-[#171717] hover:text-[#ECEDE7] cursor-pointer"
            >
              + Add Space
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => savePropertyPatch({ spaces: draft.spaces }, "Spaces & Suites")}
              className="nr-pill nr-pill-dark !py-2 !px-5 !text-[10px] cursor-pointer"
            >
              <span className="nr-pill-dot" />
              <span>{saving ? "PUBLISHING..." : "SAVE & PUBLISH"}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {draft.spaces.map((sp, idx) => (
            <div key={sp.id || idx} className="border border-[#171717] p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#171717]/20 pb-2">
                <span className="font-bold text-[12px] uppercase">{sp.name}</span>
                {draft.spaces.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        spaces: draft.spaces.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-[10px] uppercase text-[#D93829] hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>

              <MediaUploadInput
                label="Space Photo"
                value={sp.image}
                onChange={(url) => {
                  const next = [...draft.spaces]
                  next[idx] = { ...next[idx], image: url }
                  setDraft({ ...draft, spaces: next })
                }}
                folder="spaces"
              />

              <div className="grid grid-cols-2 gap-3 text-[11px]">
                <div>
                  <label className="block text-[9.5px] uppercase text-[#171717]/55">Title</label>
                  <input
                    value={sp.name}
                    onChange={(e) => {
                      const next = [...draft.spaces]
                      next[idx] = { ...next[idx], name: e.target.value }
                      setDraft({ ...draft, spaces: next })
                    }}
                    className="nr-input"
                  />
                </div>
                <div>
                  <label className="block text-[9.5px] uppercase text-[#171717]/55">Subtitle</label>
                  <input
                    value={sp.subtitle}
                    onChange={(e) => {
                      const next = [...draft.spaces]
                      next[idx] = { ...next[idx], subtitle: e.target.value }
                      setDraft({ ...draft, spaces: next })
                    }}
                    className="nr-input"
                  />
                </div>
                <div>
                  <label className="block text-[9.5px] uppercase text-[#171717]/55">Beds / Setup</label>
                  <input
                    value={sp.beds}
                    onChange={(e) => {
                      const next = [...draft.spaces]
                      next[idx] = { ...next[idx], beds: e.target.value }
                      setDraft({ ...draft, spaces: next })
                    }}
                    className="nr-input"
                  />
                </div>
                <div>
                  <label className="block text-[9.5px] uppercase text-[#171717]/55">Capacity</label>
                  <input
                    value={sp.capacity}
                    onChange={(e) => {
                      const next = [...draft.spaces]
                      next[idx] = { ...next[idx], capacity: e.target.value }
                      setDraft({ ...draft, spaces: next })
                    }}
                    className="nr-input"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/55 mb-1">
                  Highlights (one per line)
                </label>
                <textarea
                  rows={3}
                  value={sp.highlights.join("\n")}
                  onChange={(e) => {
                    const next = [...draft.spaces]
                    next[idx] = {
                      ...next[idx],
                      highlights: e.target.value.split("\n").filter((l) => l.trim().length > 0),
                    }
                    setDraft({ ...draft, spaces: next })
                  }}
                  className="nr-input resize-none text-[11px]"
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  /* =========================================================================
     CMS 5: AMENITIES & SHOWCASE PHOTOS
     ========================================================================= */
  if (section === "cms-amenities") {
    return (
      <div className="space-y-6 font-mono">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#171717] pb-3">
          <div>
            <p className="text-[9.5px] uppercase tracking-[0.08em] text-[#171717]/55">
              CMS / AMENITIES TAB
            </p>
            <h2 className="nr-h2 text-[22px]">AMENITIES &amp; FEATURE FRAMES</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {renderSectionToggle("amenities", "Amenities Tab")}
            <button
              type="button"
              onClick={() =>
                setDraft({
                  ...draft,
                  amenities: [...draft.amenities, { title: "NEW CATEGORY", items: ["New amenity"] }],
                })
              }
              className="px-3 py-2 border border-[#171717] text-[10px] uppercase hover:bg-[#171717] hover:text-[#ECEDE7] cursor-pointer"
            >
              + Add Group
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                savePropertyPatch(
                  {
                    amenities: draft.amenities,
                    amenity_showcase_images: draft.amenity_showcase_images,
                  },
                  "Amenities & Showcase"
                )
              }
              className="nr-pill nr-pill-dark !py-2 !px-5 !text-[10px] cursor-pointer"
            >
              <span className="nr-pill-dot" />
              <span>{saving ? "PUBLISHING..." : "SAVE & PUBLISH"}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {draft.amenities.map((grp, idx) => (
            <div key={idx} className="border border-[#171717] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <input
                  value={grp.title}
                  onChange={(e) => {
                    const next = [...draft.amenities]
                    next[idx] = { ...next[idx], title: e.target.value }
                    setDraft({ ...draft, amenities: next })
                  }}
                  className="nr-input font-bold uppercase"
                />
                {draft.amenities.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        amenities: draft.amenities.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-[10px] uppercase text-[#D93829] hover:underline shrink-0 cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
              <textarea
                rows={4}
                value={grp.items.join("\n")}
                onChange={(e) => {
                  const next = [...draft.amenities]
                  next[idx] = {
                    ...next[idx],
                    items: e.target.value.split("\n").filter((l) => l.trim().length > 0),
                  }
                  setDraft({ ...draft, amenities: next })
                }}
                placeholder="One amenity per line..."
                className="nr-input resize-none text-[11px]"
              />
            </div>
          ))}
        </div>

        {/* 2 Showcase Photos */}
        <div className="border border-[#171717] p-5 space-y-4">
          <h3 className="nr-h2 text-[15px]">RIGHT-HAND FEATURE FRAMES (2 PHOTOS)</h3>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {(draft.amenity_showcase_images || []).slice(0, 2).map((item, idx) => (
              <div key={idx} className="border border-[#171717]/30 p-4 space-y-3">
                <MediaUploadInput
                  label={`Showcase Frame 0${idx + 1}`}
                  value={item.url}
                  onChange={(url) => {
                    const next = [...draft.amenity_showcase_images]
                    next[idx] = { ...next[idx], url }
                    setDraft({ ...draft, amenity_showcase_images: next })
                  }}
                  folder="amenities"
                />
                <div className="grid grid-cols-2 gap-3 text-[11px]">
                  <input
                    value={item.label}
                    onChange={(e) => {
                      const next = [...draft.amenity_showcase_images]
                      next[idx] = { ...next[idx], label: e.target.value }
                      setDraft({ ...draft, amenity_showcase_images: next })
                    }}
                    placeholder="Caption left"
                    className="nr-input"
                  />
                  <input
                    value={item.badge}
                    onChange={(e) => {
                      const next = [...draft.amenity_showcase_images]
                      next[idx] = { ...next[idx], badge: e.target.value }
                      setDraft({ ...draft, amenity_showcase_images: next })
                    }}
                    placeholder="Badge right"
                    className="nr-input"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  /* =========================================================================
     CMS 6: PHOTOGRAPH ARCHIVE & MEDIA MANAGER (gallery_images table)
     ========================================================================= */
  if (section === "cms-gallery") {
    const addGalleryPhoto = async (e: React.FormEvent) => {
      e.preventDefault()
      if (!newPhoto.url.trim()) {
        notify("Upload or paste an image URL first.", "err")
        return
      }
      const res = await fetch("/api/admin/collections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          table: "gallery_images",
          record: {
            property_id: data.property.id,
            url: newPhoto.url.trim(),
            alt: newPhoto.alt.trim() || newPhoto.caption.trim() || "Eden villa photo",
            caption: newPhoto.caption.trim() || newPhoto.alt.trim(),
            space_category: newPhoto.space_category,
            is_hero: newPhoto.is_hero,
            position: data.gallery.length + 1,
          },
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.ok) {
        notify(json.error || "Could not add photo", "err")
      } else {
        notify("Photo added to gallery & live site!")
        setNewPhoto({ url: "", alt: "", caption: "", space_category: "Exterior & Pool", is_hero: false })
        await onReload()
      }
    }

    const updatePhoto = async (photo: GalleryRow, patch: Partial<GalleryRow>) => {
      const res = await fetch("/api/admin/collections", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ table: "gallery_images", id: photo.id, patch }),
      })
      if (res.ok) {
        notify("Gallery photo updated.")
        await onReload()
      }
    }

    const deletePhoto = async (id: string) => {
      if (!confirm("Remove this photograph from the archive?")) return
      const res = await fetch(`/api/admin/collections?table=gallery_images&id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      })
      if (res.ok) {
        notify("Photo removed from gallery.")
        await onReload()
      }
    }

    return (
      <div className="space-y-6 font-mono">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#171717] pb-3">
          <div>
            <p className="text-[9.5px] uppercase tracking-[0.08em] text-[#171717]/55">
              CMS / GALLERY TAB &amp; HOME 5-PHOTO COLLAGE
            </p>
            <h2 className="nr-h2 text-[22px]">PHOTOGRAPH ARCHIVE ({data.gallery.length})</h2>
          </div>
          {renderSectionToggle("gallery", "Gallery Tab")}
        </div>

        {/* Upload / Add Photo */}
        <form onSubmit={addGalleryPhoto} className="border border-[#171717] p-5 space-y-4 bg-[#E5E6DF]">
          <h3 className="nr-h2 text-[15px]">ADD NEW PHOTOGRAPH TO ARCHIVE</h3>
          <MediaUploadInput
            label="Image File or URL"
            value={newPhoto.url}
            onChange={(url) => setNewPhoto({ ...newPhoto, url })}
            folder="gallery"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px]">
            <input
              required
              placeholder="Caption shown below image"
              value={newPhoto.caption}
              onChange={(e) => setNewPhoto({ ...newPhoto, caption: e.target.value })}
              className="nr-input"
            />
            <input
              placeholder="SEO Alt text"
              value={newPhoto.alt}
              onChange={(e) => setNewPhoto({ ...newPhoto, alt: e.target.value })}
              className="nr-input"
            />
            <select
              value={newPhoto.space_category}
              onChange={(e) =>
                setNewPhoto({ ...newPhoto, space_category: e.target.value as SpaceCategory })
              }
              className="nr-input bg-transparent"
            >
              {SPACE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center justify-between">
            <label className="inline-flex items-center gap-2 text-[10.5px] cursor-pointer">
              <input
                type="checkbox"
                checked={newPhoto.is_hero}
                onChange={(e) => setNewPhoto({ ...newPhoto, is_hero: e.target.checked })}
                className="accent-[#171717]"
              />
              <span>Feature in Home Collage</span>
            </label>
            <button type="submit" className="nr-pill nr-pill-dark !py-2 !px-4 !text-[10px] cursor-pointer">
              <span className="nr-pill-dot" />
              <span>ADD TO GALLERY</span>
            </button>
          </div>
        </form>

        {/* Existing Photos Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.gallery.map((photo) => (
            <div key={photo.id} className="border border-[#171717] p-3.5 flex flex-col sm:flex-row gap-3 text-[11px]">
              <img
                src={photo.url}
                alt={photo.alt}
                className={`w-full h-36 sm:w-24 sm:h-24 shrink-0 object-cover border border-[#171717] ${
                  photo.url.includes("host-portrait") ? "object-top" : "object-center"
                }`}
              />
              <div className="flex-1 min-w-0 space-y-2">
                <input
                  defaultValue={photo.caption || ""}
                  onBlur={(e) => {
                    if (e.target.value !== (photo.caption || "")) {
                      updatePhoto(photo, { caption: e.target.value })
                    }
                  }}
                  className="nr-input text-[11px]"
                  placeholder="Caption"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={photo.space_category}
                    onChange={(e) =>
                      updatePhoto(photo, { space_category: e.target.value as SpaceCategory })
                    }
                    className="border border-[#171717]/40 bg-[#ECEDE7] px-1.5 py-0.5 text-[9.5px]"
                  >
                    {SPACE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => updatePhoto(photo, { is_hero: !photo.is_hero })}
                    className={`px-2 py-0.5 text-[9px] uppercase border cursor-pointer ${
                      photo.is_hero
                        ? "bg-[#4C9A4A] text-[#ECEDE7] border-[#4C9A4A]"
                        : "border-[#171717]/35"
                    }`}
                  >
                    {photo.is_hero ? "★ Home Collage" : "Gallery Only"}
                  </button>
                  <input
                    type="number"
                    defaultValue={photo.position}
                    title="Sort Position"
                    onBlur={(e) => {
                      const pos = Number(e.target.value)
                      if (pos !== photo.position) updatePhoto(photo, { position: pos })
                    }}
                    className="w-12 border border-[#171717]/35 px-1.5 py-0.5 text-[9.5px]"
                  />
                  <button
                    type="button"
                    onClick={() => deletePhoto(photo.id)}
                    className="ml-auto text-[9.5px] uppercase text-[#D93829] hover:underline cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  /* =========================================================================
     CMS 7: LOCATION, MAP NEIGHBORHOOD & WHAT'S NEAR PINS
     ========================================================================= */
  if (section === "cms-location") {
    const addPlace = async (e: React.FormEvent) => {
      e.preventDefault()
      const res = await fetch("/api/admin/collections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          table: "nearby_places",
          record: {
            property_id: data.property.id,
            ...newPlace,
            latitude: Number(newPlace.latitude),
            longitude: Number(newPlace.longitude),
            position: data.nearby.length + 1,
          },
        }),
      })
      if (res.ok) {
        notify("Nearby map pin added!")
        setNewPlace({
          name: "",
          category: "Dining & Coffee",
          travel_time: "5 min",
          travel_mode: "walk",
          latitude: data.property.latitude,
          longitude: data.property.longitude,
          host_tip: "",
        })
        await onReload()
      }
    }

    const updatePlace = async (place: NearbyRow, patch: Partial<NearbyRow>) => {
      const res = await fetch("/api/admin/collections", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ table: "nearby_places", id: place.id, patch }),
      })
      if (res.ok) {
        notify("Nearby pin updated.")
        await onReload()
      }
    }

    const deletePlace = async (id: string) => {
      if (!confirm("Delete this nearby place?")) return
      const res = await fetch(`/api/admin/collections?table=nearby_places&id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      })
      if (res.ok) {
        notify("Nearby pin removed.")
        await onReload()
      }
    }

    return (
      <div className="space-y-6 font-mono">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#171717] pb-3">
          <div>
            <p className="text-[9.5px] uppercase tracking-[0.08em] text-[#171717]/55">
              CMS / MAP &amp; WHAT&apos;S NEAR TABS
            </p>
            <h2 className="nr-h2 text-[22px]">NEIGHBORHOOD, TRAVEL TIMES &amp; LOCAL GUIDE</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {renderSectionToggle("location", "Map Tab")}
            {renderSectionToggle("nearby", "What's Near Tab")}
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                savePropertyPatch(
                  {
                    neighborhood_title: draft.neighborhood_title,
                    neighborhood_description: draft.neighborhood_description,
                    travel_times: draft.travel_times,
                    arrival_title: draft.arrival_title,
                    arrival_note: draft.arrival_note,
                  },
                  "Neighborhood & Travel Times"
                )
              }
              className="nr-pill nr-pill-dark !py-2 !px-5 !text-[10px] cursor-pointer"
            >
              <span className="nr-pill-dot" />
              <span>{saving ? "PUBLISHING..." : "SAVE MAP INFO"}</span>
            </button>
          </div>
        </div>

        {/* Neighborhood Copy & Travel Times */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="border border-[#171717] p-5 space-y-3">
            <h3 className="nr-h2 text-[15px]">MAP SIDEBAR COPY</h3>
            <input
              value={draft.neighborhood_title}
              onChange={(e) => setDraft({ ...draft, neighborhood_title: e.target.value })}
              placeholder="Neighborhood Title"
              className="nr-input font-bold"
            />
            <textarea
              rows={3}
              value={draft.neighborhood_description}
              onChange={(e) => setDraft({ ...draft, neighborhood_description: e.target.value })}
              className="nr-input resize-none"
            />
            <input
              value={draft.arrival_title}
              onChange={(e) => setDraft({ ...draft, arrival_title: e.target.value })}
              placeholder="Arrival card heading"
              className="nr-input font-bold"
            />
            <textarea
              rows={2}
              value={draft.arrival_note}
              onChange={(e) => setDraft({ ...draft, arrival_note: e.target.value })}
              className="nr-input resize-none"
            />
          </div>

          <div className="border border-[#171717] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="nr-h2 text-[15px]">KEY TRAVEL TIMES</h3>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    travel_times: [...draft.travel_times, { place: "New Landmark", time: "10 min drive" }],
                  })
                }
                className="px-2.5 py-1 border border-[#171717] text-[9.5px] uppercase cursor-pointer"
              >
                + Add Row
              </button>
            </div>
            {draft.travel_times.map((tt, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center text-[11px]">
                <input
                  value={tt.place}
                  onChange={(e) => {
                    const next = [...draft.travel_times]
                    next[idx] = { ...next[idx], place: e.target.value }
                    setDraft({ ...draft, travel_times: next })
                  }}
                  className="nr-input col-span-7"
                />
                <input
                  value={tt.time}
                  onChange={(e) => {
                    const next = [...draft.travel_times]
                    next[idx] = { ...next[idx], time: e.target.value }
                    setDraft({ ...draft, travel_times: next })
                  }}
                  className="nr-input col-span-4"
                />
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      travel_times: draft.travel_times.filter((_, i) => i !== idx),
                    })
                  }
                  className="col-span-1 text-[#D93829] text-right cursor-pointer"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Add Nearby Pin */}
        <form onSubmit={addPlace} className="border border-[#171717] p-5 space-y-3 bg-[#E5E6DF] text-[11px]">
          <h3 className="nr-h2 text-[15px]">ADD NEW &ldquo;WHAT&apos;S NEAR&rdquo; MAP PIN</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              required
              placeholder="Place Name"
              value={newPlace.name}
              onChange={(e) => setNewPlace({ ...newPlace, name: e.target.value })}
              className="nr-input"
            />
            <select
              value={newPlace.category}
              onChange={(e) => setNewPlace({ ...newPlace, category: e.target.value as NearbyCategory })}
              className="nr-input bg-transparent"
            >
              {NEARBY_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                placeholder="5 min"
                value={newPlace.travel_time}
                onChange={(e) => setNewPlace({ ...newPlace, travel_time: e.target.value })}
                className="nr-input"
              />
              <select
                value={newPlace.travel_mode}
                onChange={(e) =>
                  setNewPlace({ ...newPlace, travel_mode: e.target.value as "walk" | "drive" | "boat" })
                }
                className="nr-input bg-transparent"
              >
                <option value="walk">walk</option>
                <option value="drive">drive</option>
                <option value="boat">boat</option>
              </select>
            </div>
            <input
              type="number"
              step="0.0001"
              required
              placeholder="Latitude"
              value={newPlace.latitude}
              onChange={(e) => setNewPlace({ ...newPlace, latitude: Number(e.target.value) })}
              className="nr-input"
            />
            <input
              type="number"
              step="0.0001"
              required
              placeholder="Longitude"
              value={newPlace.longitude}
              onChange={(e) => setNewPlace({ ...newPlace, longitude: Number(e.target.value) })}
              className="nr-input"
            />
            <input
              required
              placeholder="Personal host tip..."
              value={newPlace.host_tip}
              onChange={(e) => setNewPlace({ ...newPlace, host_tip: e.target.value })}
              className="nr-input"
            />
          </div>
          <button type="submit" className="nr-pill nr-pill-dark !py-2 !px-4 !text-[10px] cursor-pointer">
            <span className="nr-pill-dot" />
            <span>ADD MAP PIN</span>
          </button>
        </form>

        {/* Existing Nearby Pins */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {data.nearby.map((place, idx) => (
            <div key={place.id} className="border border-[#171717] p-4 space-y-2 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold">
                  {String(idx + 1).padStart(2, "0")} · {place.name}
                </span>
                <button
                  type="button"
                  onClick={() => deletePlace(place.id)}
                  className="text-[9.5px] uppercase text-[#D93829] hover:underline cursor-pointer"
                >
                  Delete
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2 text-[10px] text-[#171717]/65">
                <span>{place.category}</span>
                <span>{place.travel_time} {place.travel_mode}</span>
                <span>{place.latitude.toFixed(4)}, {place.longitude.toFixed(4)}</span>
              </div>
              <input
                defaultValue={place.host_tip}
                onBlur={(e) => {
                  if (e.target.value !== place.host_tip) {
                    updatePlace(place, { host_tip: e.target.value })
                  }
                }}
                className="nr-input text-[10.5px]"
              />
            </div>
          ))}
        </div>
      </div>
    )
  }

  /* =========================================================================
     CMS 8: SEASONAL RATES, HOUSE RULES & FAQS
     ========================================================================= */
  return (
    <div className="space-y-6 font-mono">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#171717] pb-3">
        <div>
          <p className="text-[9.5px] uppercase tracking-[0.08em] text-[#171717]/55">
            CMS / RATES &amp; FAQ TAB
          </p>
          <h2 className="nr-h2 text-[22px]">SEASONAL RATES, HOUSE RULES &amp; FAQS</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {renderSectionToggle("rates", "Rates & FAQ Tab")}
          <button
            type="button"
            disabled={saving}
            onClick={() => {
              const safeRate = sanitizeExchangeRate(draft.usd_to_tzs_rate)
              const autoConv = draft.auto_convert_currency !== false
              const displayMode: PriceDisplayMode =
                draft.price_display_mode === "tzs" ? "tzs" : "usd"
              savePropertyPatch(
                {
                  price_display_mode: displayMode,
                  usd_to_tzs_rate: safeRate,
                  auto_convert_currency: autoConv,
                  nightly_rate_usd: Number(draft.nightly_rate_usd),
                  nightly_rate_tzs: autoConv
                    ? usdToTzs(draft.nightly_rate_usd, safeRate)
                    : resolveTzsAmount(draft.nightly_rate_usd, draft.nightly_rate_tzs, safeRate, false),
                  cleaning_fee_usd: Number(draft.cleaning_fee_usd),
                  cleaning_fee_tzs: autoConv
                    ? usdToTzs(draft.cleaning_fee_usd, safeRate)
                    : resolveTzsAmount(draft.cleaning_fee_usd, draft.cleaning_fee_tzs, safeRate, false),
                  min_nights: Number(draft.min_nights),
                  direct_discount_pct: Number(draft.direct_discount_pct),
                  weekly_discount_pct: Number(draft.weekly_discount_pct),
                  free_transfer_min_nights: Number(draft.free_transfer_min_nights),
                  seasonal_rates: draft.seasonal_rates,
                  house_rules: draft.house_rules,
                  faqs: draft.faqs,
                },
                "Rates, Currency, Rules & FAQs"
              )
            }}
            className="nr-pill nr-pill-dark !py-2 !px-5 !text-[10px] cursor-pointer"
          >
            <span className="nr-pill-dot" />
            <span>{saving ? "PUBLISHING..." : "SAVE & PUBLISH"}</span>
          </button>
        </div>
      </div>

      {/* Base Pricing, Currency Switch & Conversion */}
      {(() => {
        const safeRate = sanitizeExchangeRate(draft.usd_to_tzs_rate)
        const autoConv = draft.auto_convert_currency !== false
        const displayMode: PriceDisplayMode =
          draft.price_display_mode === "tzs" ? "tzs" : "usd"
        const nightlyTzs = resolveTzsAmount(
          draft.nightly_rate_usd,
          draft.nightly_rate_tzs,
          safeRate,
          autoConv
        )
        const cleaningTzs = resolveTzsAmount(
          draft.cleaning_fee_usd,
          draft.cleaning_fee_tzs,
          safeRate,
          autoConv
        )
        return (
          <div className="border border-[#171717] p-4 sm:p-5 bg-[#E5E6DF] space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="nr-h2 text-[15px]">BASE NIGHTLY RATE, CURRENCY &amp; FEES</h3>
              <div className="inline-flex border border-[#171717] bg-[#ECEDE7] text-[9.5px] uppercase">
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, price_display_mode: "usd" })}
                  className={`px-3 py-1 cursor-pointer ${
                    displayMode === "usd"
                      ? "bg-[#171717] text-[#ECEDE7] font-bold"
                      : "text-[#171717]/65"
                  }`}
                >
                  Show USD ($)
                </button>
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, price_display_mode: "tzs" })}
                  className={`px-3 py-1 border-l border-[#171717] cursor-pointer ${
                    displayMode === "tzs"
                      ? "bg-[#171717] text-[#ECEDE7] font-bold"
                      : "text-[#171717]/65"
                  }`}
                >
                  Show TZS (TSh)
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#ECEDE7] border border-[#171717]/25 px-3 py-2 text-[10.5px]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoConv}
                  onChange={(e) => {
                    const nextAuto = e.target.checked
                    setDraft({
                      ...draft,
                      auto_convert_currency: nextAuto,
                      ...(nextAuto
                        ? {
                            nightly_rate_tzs: usdToTzs(draft.nightly_rate_usd, safeRate),
                            cleaning_fee_tzs: usdToTzs(draft.cleaning_fee_usd, safeRate),
                          }
                        : {
                            nightly_rate_tzs: nightlyTzs,
                            cleaning_fee_tzs: cleaningTzs,
                          }),
                    })
                  }}
                  className="accent-[#171717]"
                />
                <span className="font-bold">
                  Auto-Convert USD ↔ TZS ({autoConv ? "Auto" : "Custom per Currency"})
                </span>
              </label>

              <div className="flex items-center gap-2">
                <span className="text-[9.5px] uppercase text-[#171717]/60">1 USD =</span>
                <input
                  type="number"
                  min={100}
                  step={10}
                  value={draft.usd_to_tzs_rate ?? safeRate}
                  onChange={(e) => {
                    const nextRate = Number(e.target.value)
                    setDraft({
                      ...draft,
                      usd_to_tzs_rate: nextRate,
                      ...(autoConv && nextRate > 0
                        ? {
                            nightly_rate_tzs: usdToTzs(draft.nightly_rate_usd, nextRate),
                            cleaning_fee_tzs: usdToTzs(draft.cleaning_fee_usd, nextRate),
                          }
                        : {}),
                    })
                  }}
                  className="w-24 border-b border-[#171717] bg-transparent px-1 py-0.5 text-[11px] font-bold text-center focus:outline-none"
                />
                <span className="text-[9.5px] uppercase text-[#171717]/60">TZS</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Base Nightly ($)</label>
                <input
                  type="number"
                  min={1}
                  value={draft.nightly_rate_usd}
                  onChange={(e) => {
                    const usd = Number(e.target.value)
                    setDraft({
                      ...draft,
                      nightly_rate_usd: usd,
                      ...(autoConv ? { nightly_rate_tzs: usdToTzs(usd, safeRate) } : {}),
                    })
                  }}
                  className="nr-input font-bold"
                />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">
                  Base Nightly (TSh) {autoConv ? "· Auto" : "· Custom"}
                </label>
                <input
                  type="number"
                  min={1000}
                  step={1000}
                  value={nightlyTzs}
                  onChange={(e) => {
                    const tzs = Number(e.target.value)
                    setDraft({
                      ...draft,
                      nightly_rate_tzs: tzs,
                      ...(autoConv ? { nightly_rate_usd: tzsToUsd(tzs, safeRate) } : {}),
                    })
                  }}
                  className="nr-input font-bold"
                />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Cleaning Fee ($)</label>
                <input
                  type="number"
                  min={0}
                  value={draft.cleaning_fee_usd}
                  onChange={(e) => {
                    const usd = Number(e.target.value)
                    setDraft({
                      ...draft,
                      cleaning_fee_usd: usd,
                      ...(autoConv ? { cleaning_fee_tzs: usdToTzs(usd, safeRate) } : {}),
                    })
                  }}
                  className="nr-input"
                />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">
                  Cleaning Fee (TSh) {autoConv ? "· Auto" : "· Custom"}
                </label>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={cleaningTzs}
                  onChange={(e) => {
                    const tzs = Number(e.target.value)
                    setDraft({
                      ...draft,
                      cleaning_fee_tzs: tzs,
                      ...(autoConv ? { cleaning_fee_usd: tzsToUsd(tzs, safeRate) } : {}),
                    })
                  }}
                  className="nr-input"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Min Nights</label>
                <input
                  type="number"
                  min={1}
                  value={draft.min_nights}
                  onChange={(e) => setDraft({ ...draft, min_nights: Number(e.target.value) })}
                  className="nr-input"
                />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Direct Savings %</label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={draft.direct_discount_pct}
                  onChange={(e) => setDraft({ ...draft, direct_discount_pct: Number(e.target.value) })}
                  className="nr-input"
                />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">7+ Night Disc. %</label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={draft.weekly_discount_pct}
                  onChange={(e) => setDraft({ ...draft, weekly_discount_pct: Number(e.target.value) })}
                  className="nr-input"
                />
              </div>
              <div>
                <label className="block text-[9.5px] uppercase text-[#171717]/60">Free Transfer Nts</label>
                <input
                  type="number"
                  min={0}
                  value={draft.free_transfer_min_nights}
                  onChange={(e) => setDraft({ ...draft, free_transfer_min_nights: Number(e.target.value) })}
                  className="nr-input"
                />
              </div>
            </div>
          </div>
        )
      })()}

      {/* Seasonal Rates */}
      <div className="border border-[#171717] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="nr-h2 text-[15px]">SEASONAL RATE TABLE</h3>
          <button
            type="button"
            onClick={() =>
              setDraft({
                ...draft,
                seasonal_rates: [
                  ...draft.seasonal_rates,
                  { season: "New Season", months: "Jan – Feb", directNightlyUsd: 240, airbnbNightlyUsd: 274, minNights: 2 },
                ],
              })
            }
            className="px-2.5 py-1 border border-[#171717] text-[9.5px] uppercase cursor-pointer"
          >
            + Add Season
          </button>
        </div>
        <div className="hidden sm:grid sm:grid-cols-12 gap-2 text-[9px] uppercase tracking-[0.08em] text-[#171717]/55 border-b border-[#171717]/20 pb-1.5">
          <span className="col-span-3">Season Name</span>
          <span className="col-span-3">Months</span>
          <span className="col-span-2">Direct ($/nt)</span>
          <span className="col-span-2">Airbnb Est. ($/nt)</span>
          <span className="col-span-1">Min Nts</span>
          <span className="col-span-1 text-right">Del</span>
        </div>
        {draft.seasonal_rates.map((r, idx) => (
          <div key={idx} className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-center text-[11px] border-b border-[#171717]/15 pb-3 sm:border-b-0 sm:pb-0">
            <input
              value={r.season}
              onChange={(e) => {
                const next = [...draft.seasonal_rates]
                next[idx] = { ...next[idx], season: e.target.value }
                setDraft({ ...draft, seasonal_rates: next })
              }}
              placeholder="Season"
              className="nr-input col-span-2 sm:col-span-3"
            />
            <input
              value={r.months}
              onChange={(e) => {
                const next = [...draft.seasonal_rates]
                next[idx] = { ...next[idx], months: e.target.value }
                setDraft({ ...draft, seasonal_rates: next })
              }}
              placeholder="Months"
              className="nr-input col-span-2 sm:col-span-3"
            />
            <input
              type="number"
              value={r.directNightlyUsd}
              onChange={(e) => {
                const next = [...draft.seasonal_rates]
                next[idx] = { ...next[idx], directNightlyUsd: Number(e.target.value) }
                setDraft({ ...draft, seasonal_rates: next })
              }}
              placeholder="Direct $"
              className="nr-input sm:col-span-2"
            />
            <input
              type="number"
              value={r.airbnbNightlyUsd}
              onChange={(e) => {
                const next = [...draft.seasonal_rates]
                next[idx] = { ...next[idx], airbnbNightlyUsd: Number(e.target.value) }
                setDraft({ ...draft, seasonal_rates: next })
              }}
              placeholder="Airbnb $"
              className="nr-input sm:col-span-2"
            />
            <input
              type="number"
              value={r.minNights}
              onChange={(e) => {
                const next = [...draft.seasonal_rates]
                next[idx] = { ...next[idx], minNights: Number(e.target.value) }
                setDraft({ ...draft, seasonal_rates: next })
              }}
              placeholder="Min nt"
              className="nr-input sm:col-span-1"
            />
            <button
              type="button"
              onClick={() =>
                setDraft({
                  ...draft,
                  seasonal_rates: draft.seasonal_rates.filter((_, i) => i !== idx),
                })
              }
              className="sm:col-span-1 text-[#D93829] text-right cursor-pointer"
            >
              ×
            </button>
          </div>
        ))}
      </div>

      {/* House Rules */}
      <div className="border border-[#171717] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="nr-h2 text-[15px]">HOUSE RULES</h3>
          <button
            type="button"
            onClick={() =>
              setDraft({
                ...draft,
                house_rules: [...draft.house_rules, { title: "New Rule", detail: "" }],
              })
            }
            className="px-2.5 py-1 border border-[#171717] text-[9.5px] uppercase cursor-pointer"
          >
            + Add Rule
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {draft.house_rules.map((rule, idx) => (
            <div key={idx} className="border border-[#171717]/30 p-3 space-y-2 text-[11px]">
              <div className="flex justify-between gap-2">
                <input
                  value={rule.title}
                  onChange={(e) => {
                    const next = [...draft.house_rules]
                    next[idx] = { ...next[idx], title: e.target.value }
                    setDraft({ ...draft, house_rules: next })
                  }}
                  className="nr-input font-bold"
                />
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      house_rules: draft.house_rules.filter((_, i) => i !== idx),
                    })
                  }
                  className="text-[#D93829] cursor-pointer"
                >
                  ×
                </button>
              </div>
              <textarea
                rows={3}
                value={rule.detail}
                onChange={(e) => {
                  const next = [...draft.house_rules]
                  next[idx] = { ...next[idx], detail: e.target.value }
                  setDraft({ ...draft, house_rules: next })
                }}
                className="nr-input resize-none"
              />
            </div>
          ))}
        </div>
      </div>

      {/* FAQs */}
      <div className="border border-[#171717] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="nr-h2 text-[15px]">FREQUENTLY ASKED QUESTIONS (SHOWN IN SEARCH RESULTS)</h3>
          <button
            type="button"
            onClick={() =>
              setDraft({
                ...draft,
                faqs: [...draft.faqs, { q: "New guest question?", a: "" }],
              })
            }
            className="px-2.5 py-1 border border-[#171717] text-[9.5px] uppercase cursor-pointer"
          >
            + Add FAQ
          </button>
        </div>
        {draft.faqs.map((faq, idx) => (
          <div key={idx} className="border border-[#171717]/30 p-3.5 space-y-2 text-[11px]">
            <div className="flex justify-between gap-2">
              <input
                value={faq.q}
                onChange={(e) => {
                  const next = [...draft.faqs]
                  next[idx] = { ...next[idx], q: e.target.value }
                  setDraft({ ...draft, faqs: next })
                }}
                placeholder="Question"
                className="nr-input font-bold"
              />
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    faqs: draft.faqs.filter((_, i) => i !== idx),
                  })
                }
                className="text-[#D93829] cursor-pointer"
              >
                ×
              </button>
            </div>
            <textarea
              rows={2}
              value={faq.a}
              onChange={(e) => {
                const next = [...draft.faqs]
                next[idx] = { ...next[idx], a: e.target.value }
                setDraft({ ...draft, faqs: next })
              }}
              placeholder="Answer"
              className="nr-input resize-none"
            />
          </div>
        ))}
      </div>
    </div>
  )
}
