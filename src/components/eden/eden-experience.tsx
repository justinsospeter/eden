"use client"

import React, { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import dynamic from "next/dynamic"
import { AnimatePresence, motion } from "motion/react"
import type {
  EdenProperty,
  GalleryPhoto,
  NearbyCategory,
  SpaceCategory,
} from "@/lib/data/property"
import {
  computePromotionDiscount,
  formatActivePrice,
  getBestAutomaticOffer,
  resolveTzsAmount,
  usdToTzs,
} from "@/lib/pricing/currency"
import { CircularStamp, EditorialAccordion, PillButton } from "./editorial-ui"
import { BookingDrawer } from "./booking-drawer"

const EdenMap = dynamic(() => import("./eden-map"), {
  ssr: false,
  loading: () => (
    <div className="nr-frame h-full min-h-[340px] w-full bg-[#E3E4DD] flex items-center justify-center font-mono text-[11px] uppercase tracking-[0.08em] text-[#171717]/55">
      Loading Masaki Peninsula Map...
    </div>
  ),
})

type TabId =
  | "home"
  | "overview"
  | "spaces"
  | "amenities"
  | "gallery"
  | "location"
  | "nearby"
  | "rates"
  | "reviews"

const GALLERY_FILTERS: ("All" | SpaceCategory)[] = [
  "All",
  "Exterior & Pool",
  "Living & Dining",
  "Bedrooms",
  "Bath & Wellness",
  "Workspace & Details",
]

const NEARBY_FILTERS: ("All" | NearbyCategory)[] = [
  "All",
  "Dining & Coffee",
  "Beaches & Nature",
  "Culture & Markets",
  "Wellness & Nightlife",
]

export function EdenExperience({ property }: { property: EdenProperty }) {
  const [activeTab, setActiveTab] = useState<TabId>("home")
  const [galleryFilter, setGalleryFilter] = useState<"All" | SpaceCategory>("All")
  const [activeGalleryIdx, setActiveGalleryIdx] = useState(0)
  const [nearbyFilter, setNearbyFilter] = useState<"All" | NearbyCategory>("All")
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null)
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const [bookingOpen, setBookingOpen] = useState(false)

  const sec = property.publishedSections

  const visibleTabs = useMemo(() => {
    const list: { id: TabId; label: string }[] = [{ id: "home", label: "Home" }]
    if (sec.overview || sec.host) {
      const label =
        sec.overview && sec.host
          ? "Overview & Host"
          : sec.overview
            ? "Overview"
            : "Host"
      list.push({ id: "overview", label })
    }
    if (sec.spaces) list.push({ id: "spaces", label: "Spaces" })
    if (sec.amenities) list.push({ id: "amenities", label: "Amenities" })
    if (sec.gallery) list.push({ id: "gallery", label: "Gallery" })
    if (sec.location) list.push({ id: "location", label: "Map" })
    if (sec.nearby) list.push({ id: "nearby", label: "What's Near" })
    if (sec.rates) list.push({ id: "rates", label: "Rates & FAQ" })
    if (sec.reviews) list.push({ id: "reviews", label: "Reviews" })
    return list
  }, [sec])

  useEffect(() => {
    const hash = window.location.hash.replace("#", "") as TabId
    if (visibleTabs.some((t) => t.id === hash)) {
      setActiveTab(hash)
    }
  }, [visibleTabs])

  // Privacy-first anonymous visitor beacon (once per browser session)
  useEffect(() => {
    try {
      const sessionKey = `eden_visit_logged_${property.slug}`
      if (sessionStorage.getItem(sessionKey)) return
      sessionStorage.setItem(sessionKey, "1")

      let visitorId = localStorage.getItem("eden_vid")
      if (!visitorId) {
        visitorId =
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
        localStorage.setItem("eden_vid", visitorId)
      }

      const w = window.innerWidth
      const deviceType = w < 640 ? "mobile" : w < 1024 ? "tablet" : "desktop"
      const timezone =
        typeof Intl !== "undefined"
          ? Intl.DateTimeFormat().resolvedOptions().timeZone
          : undefined

      fetch("/api/analytics/visit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: property.id,
          visitorId,
          path: window.location.pathname || "/",
          referrer: document.referrer || "",
          deviceType,
          timezone,
        }),
        keepalive: true,
      }).catch(() => {})
    } catch {
      // Ignore storage / network errors silently
    }
  }, [property.id, property.slug])

  const selectTab = (tab: TabId) => {
    setActiveTab(tab)
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", tab === "home" ? window.location.pathname : `#${tab}`)
      requestAnimationFrame(() => {
        const activeBtn = document.querySelector(
          `button[role="tab"][data-tab-id="${tab}"]`
        )
        activeBtn?.scrollIntoView({
          behavior: "smooth",
          inline: "center",
          block: "nearest",
        })
      })
    }
  }

  const activeGalleryFilters = useMemo(() => {
    const present = new Set(property.gallery.map((g) => g.category))
    return GALLERY_FILTERS.filter((c) => c === "All" || present.has(c))
  }, [property.gallery])

  const filteredGallery = useMemo(() => {
    if (galleryFilter === "All") return property.gallery
    return property.gallery.filter((g) => g.category === galleryFilter)
  }, [property.gallery, galleryFilter])

  const safeGalleryIdx = Math.min(
    activeGalleryIdx,
    Math.max(0, filteredGallery.length - 1)
  )
  const currentGalleryPhoto = filteredGallery[safeGalleryIdx] || property.gallery[0]

  const filteredNearby = useMemo(() => {
    if (nearbyFilter === "All") return property.nearby
    return property.nearby.filter((n) => n.category === nearbyFilter)
  }, [property.nearby, nearbyFilter])

  const heroMosaicPhotos = useMemo(() => {
    const wanted = ["g-living", "g-primary", "g-kitchen", "g-bath", "g-rooftop"]
    const matched = wanted
      .map((id) => property.gallery.find((g) => g.id === id))
      .filter((x): x is GalleryPhoto => Boolean(x))
    return matched.length === 5 ? matched : property.gallery.slice(1, 6)
  }, [property.gallery])

  useEffect(() => {
    if (lightboxIndex === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIndex(null)
      if (e.key === "ArrowRight") {
        setLightboxIndex((p) =>
          p === null ? null : (p + 1) % property.gallery.length
        )
      }
      if (e.key === "ArrowLeft") {
        setLightboxIndex((p) =>
          p === null
            ? null
            : (p - 1 + property.gallery.length) % property.gallery.length
        )
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [lightboxIndex, property.gallery.length])

  const openPhotoInLightbox = (photo: GalleryPhoto) => {
    const idx = property.gallery.findIndex((g) => g.id === photo.id)
    setLightboxIndex(idx >= 0 ? idx : 0)
  }

  const activeLightboxPhoto =
    lightboxIndex !== null ? property.gallery[lightboxIndex] : null

  const activePlace = useMemo(
    () => property.nearby.find((p) => p.id === selectedPlaceId) || null,
    [property.nearby, selectedPlaceId]
  )

  const displayCurrency = property.priceDisplayMode
  const activeOffer = useMemo(
    () =>
      getBestAutomaticOffer(
        property.promotions,
        property.nightlyRateUsd,
        property.nightlyRateTzs,
        property.usdToTzsRate,
        { forDisplayBanner: true }
      ),
    [
      property.promotions,
      property.nightlyRateUsd,
      property.nightlyRateTzs,
      property.usdToTzsRate,
    ]
  )
  const hasPromoCodes = useMemo(
    () => property.promotions.some((p) => p.kind === "promo_code" && p.isActive),
    [property.promotions]
  )

  const baseNightlyFormatted = formatActivePrice(
    property.nightlyRateUsd,
    property.nightlyRateTzs,
    displayCurrency
  )
  const effectiveNightlyFormatted = activeOffer
    ? formatActivePrice(activeOffer.finalUsd, activeOffer.finalTzs, displayCurrency)
    : baseNightlyFormatted
  const effectiveNightlyCompact = activeOffer
    ? formatActivePrice(activeOffer.finalUsd, activeOffer.finalTzs, displayCurrency, {
        compactTzs: true,
      })
    : formatActivePrice(property.nightlyRateUsd, property.nightlyRateTzs, displayCurrency, {
        compactTzs: true,
      })
  const cleaningFeeFormatted = formatActivePrice(
    property.cleaningFeeUsd,
    property.cleaningFeeTzs,
    displayCurrency
  )

  return (
    <div className="min-h-dvh lg:h-dvh lg:overflow-hidden flex flex-col bg-[#ECEDE7] text-[#171717]">
      {/* =====================================================================
          1. COMPACT TOP BAR (48px)
         ===================================================================== */}
      <header className="h-[48px] shrink-0 w-full bg-[#ECEDE7] border-b border-[#171717]">
        <div className="nr-container h-full grid grid-cols-2 lg:grid-cols-3 items-center">
          {/* Left: Location & Rating */}
          <div className="hidden lg:flex items-center gap-3 font-mono text-[11px] text-[#171717]/70">
            <span className="uppercase tracking-[0.06em]">{property.city}, {property.country}</span>
            <span aria-hidden>·</span>
            <span className="text-[#171717] font-bold">★ {property.rating}</span>
            <span>({property.reviewCount})</span>
          </div>

          {/* Center: Wordmark */}
          <div className="flex items-center justify-start lg:justify-center">
            <button
              type="button"
              onClick={() => selectTab("home")}
              className="font-display text-[15px] uppercase tracking-[0.22em] text-[#171717] hover:opacity-65 transition-opacity cursor-pointer"
            >
              {property.name}
            </button>
          </div>

          {/* Right: Rate (with visual offer discount) + Airbnb + Reserve */}
          <div className="flex items-center justify-end gap-3 sm:gap-4 font-mono text-[11px]">
            <div className="hidden sm:flex items-center gap-1.5">
              {activeOffer ? (
                <>
                  <span className="px-1.5 py-0.5 bg-[#4C9A4A] text-[#ECEDE7] text-[8.5px] uppercase tracking-[0.06em]">
                    {activeOffer.badge}
                  </span>
                  <span className="text-[#171717]/40 line-through text-[10px]">
                    {baseNightlyFormatted}
                  </span>
                  <span className="text-[#171717] font-bold">
                    {effectiveNightlyFormatted}/nt
                  </span>
                </>
              ) : (
                <span className="text-[#171717]/65">
                  {baseNightlyFormatted}/night
                </span>
              )}
            </div>
            <a
              href={property.airbnbUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:inline hover:opacity-55 transition-opacity"
            >
              Airbnb ↗
            </a>
            <button
              type="button"
              onClick={() => setBookingOpen(true)}
              className="nr-pill nr-pill-dark !px-4 !py-1.5 !text-[10px] cursor-pointer"
            >
              <span aria-hidden className="nr-pill-dot" />
              <span>RESERVE</span>
            </button>
          </div>
        </div>
      </header>

      {/* =====================================================================
          2. HAIRLINE TAB NAVIGATION BAR (40px)
         ===================================================================== */}
      <nav
        aria-label="Explore Eden sections"
        className="h-[40px] shrink-0 w-full bg-[#ECEDE7] border-b border-[#171717]"
      >
        <div className="nr-container h-full flex items-center justify-between gap-4 font-mono">
          <div
            role="tablist"
            className="flex items-center gap-x-5 lg:gap-x-7 overflow-x-auto no-scrollbar text-[11.5px] h-full"
          >
            {visibleTabs.map((tab) => {
              const active = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  data-tab-id={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => selectTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors h-full text-[11px] sm:text-[11.5px] ${
                    active
                      ? "text-[#171717] font-bold"
                      : "text-[#171717]/45 hover:text-[#171717]"
                  }`}
                >
                  {active && (
                    <span
                      aria-hidden
                      className="inline-block w-[4px] h-[4px] rounded-full bg-[#171717]"
                    />
                  )}
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>

          <span className="hidden xl:inline text-[10px] uppercase tracking-[0.08em] text-[#4C9A4A] shrink-0">
            {activeOffer
              ? `${activeOffer.badge} · ${activeOffer.offer.title}`
              : `Save ${property.directDiscountPct}% booking direct`}
          </span>
        </div>
      </nav>

      {/* =====================================================================
          3. FIXED-VIEWPORT MAIN STAGE (flex-1 min-h-0 — Zero Scroll on Desktop)
         ===================================================================== */}
      <main className="flex-1 min-h-0 lg:overflow-hidden relative">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="h-full w-full"
          >
            {/* ==================== TAB 0: HOME (7 IMAGES IN ONE NON-SCROLL VIEWPORT!) ==================== */}
            {activeTab === "home" && (
              <section className="h-full w-full grid grid-cols-1 lg:grid-cols-12 items-stretch">
                {/* Col 1 (4/12): Full-Height B&W Architectural Hero */}
                <div className="lg:col-span-4 relative min-h-[320px] sm:min-h-[380px] lg:min-h-0 h-full overflow-hidden bg-[#171717] border-b lg:border-b-0 lg:border-r border-[#171717] group">
                  <img
                    src={property.heroBwImage}
                    alt="Monochrome architectural study of Eden's limewashed plaster arches"
                    fetchPriority="high"
                    className="absolute inset-0 w-full h-full object-cover object-center grayscale group-hover:scale-[1.02] transition-transform duration-700"
                  />
                  <div className="absolute top-3.5 left-3.5 max-w-[calc(100%-1.75rem)] truncate bg-[#ECEDE7]/95 border border-[#171717] px-2.5 py-1 font-mono text-[8.5px] sm:text-[9.5px] uppercase tracking-[0.08em] text-[#171717]">
                    {property.locationLabel}
                  </div>
                  <div className="absolute bottom-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2">
                    {sec.gallery && (
                      <button
                        type="button"
                        onClick={() => selectTab("gallery")}
                        className="nr-pill nr-pill-dark !px-3 sm:!px-3.5 !py-1.5 !text-[9px] sm:!text-[9.5px] cursor-pointer"
                      >
                        <span aria-hidden className="nr-pill-dot" />
                        <span>ALL {property.gallery.length} PHOTOS</span>
                      </button>
                    )}
                    {sec.location && (
                      <button
                        type="button"
                        onClick={() => selectTab("location")}
                        className="bg-[#ECEDE7]/95 border border-[#171717] px-2.5 py-1 font-mono text-[9px] sm:text-[9.5px] uppercase tracking-[0.06em] text-[#171717] hover:bg-[#171717] hover:text-[#ECEDE7] transition-colors cursor-pointer"
                      >
                        VIEW MAP ↗
                      </button>
                    )}
                  </div>
                </div>

                {/* Col 2 (4/12): Centered NATUREAL Editorial Hero + Primary Courtyard Pool */}
                <div className="lg:col-span-4 h-full flex flex-col items-center justify-between text-center px-5 sm:px-6 py-6 lg:py-6 border-b lg:border-b-0 lg:border-r border-[#171717]">
                  <div className="space-y-2">
                    <p className="font-mono text-[9px] sm:text-[9.5px] uppercase tracking-[0.1em] sm:tracking-[0.12em] text-[#171717]/55">
                      {property.homeEyebrow}
                    </p>
                    <h1 className="nr-h1 text-[22px] sm:text-[26px] xl:text-[31px] leading-[1.1] max-w-[340px] sm:max-w-[360px] mx-auto">
                      {property.tagline}
                    </h1>
                  </div>

                  {/* Primary Square Courtyard Pool Inset + Rotating Stamp */}
                  <div className="relative mt-7 mb-5 lg:my-3 w-[210px] sm:w-[245px] xl:w-[270px] aspect-square shrink-0">
                    <CircularStamp
                      text={property.stampText}
                      size={64}
                      className="absolute -top-5 -left-5 lg:-top-7 lg:-left-7 z-20 rounded-full bg-[#ECEDE7]/90 lg:scale-110"
                    />
                    <button
                      type="button"
                      onClick={() => openPhotoInLightbox(property.gallery[0])}
                      aria-label="Inspect plunge pool courtyard photo"
                      className="w-full h-full overflow-hidden nr-frame block cursor-zoom-in group"
                    >
                      <img
                        src={property.heroMainImage}
                        alt={`${property.name} courtyard view`}
                        fetchPriority="high"
                        className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500"
                      />
                    </button>
                  </div>

                  <div className="space-y-2.5 max-w-[340px] sm:max-w-[355px]">
                    <p className="font-mono text-[11px] sm:text-[11.5px] leading-[1.52] text-[#171717]/80">
                      {property.homeIntro}
                    </p>
                    {activeOffer && (
                      <div className="inline-flex flex-wrap items-center justify-center gap-1.5 border border-[#4C9A4A] bg-[#4C9A4A]/8 px-2.5 py-1 font-mono text-[10px]">
                        <span className="px-1.5 py-0.5 bg-[#4C9A4A] text-[#ECEDE7] text-[8.5px] font-bold uppercase tracking-[0.06em]">
                          {activeOffer.badge}
                        </span>
                        <span className="line-through text-[#171717]/45">
                          {baseNightlyFormatted}
                        </span>
                        <span className="font-bold text-[#171717]">
                          {effectiveNightlyFormatted}/nt
                        </span>
                      </div>
                    )}
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <PillButton
                        variant="dark"
                        onClick={() => setBookingOpen(true)}
                        className="!px-3.5 sm:!px-4 !py-2 !text-[9.5px] sm:!text-[10px]"
                      >
                        BOOK DIRECT · {effectiveNightlyCompact}/NT
                      </PillButton>
                      {(sec.overview || sec.host) && (
                        <PillButton
                          variant="outline"
                          onClick={() => selectTab("overview")}
                          className="!px-3.5 sm:!px-4 !py-2 !text-[9.5px] sm:!text-[10px]"
                        >
                          {sec.overview ? "READ STORY" : "MEET HOST"}
                        </PillButton>
                      )}
                    </div>
                  </div>
                </div>

                {/* Col 3 (4/12): 5-Photo Architectural Collage Filling 100% Height */}
                <div className="lg:col-span-4 h-full p-4 flex flex-col gap-3 lg:min-h-0">
                  <div className="flex items-center justify-between font-mono text-[9.5px] uppercase tracking-[0.08em] text-[#171717]/60 shrink-0">
                    <span>INSIDE {property.name} — 5 FEATURED SPACES</span>
                    {sec.spaces && (
                      <button
                        type="button"
                        onClick={() => selectTab("spaces")}
                        className="underline hover:text-[#171717] cursor-pointer"
                      >
                        Room Specs →
                      </button>
                    )}
                  </div>

                  <div className="flex-1 min-h-0 grid grid-cols-2 lg:grid-rows-3 gap-2.5">
                    {heroMosaicPhotos.map((photo, idx) => {
                      const isWide = idx === 4
                      return (
                        <button
                          key={photo.id}
                          type="button"
                          onClick={() => openPhotoInLightbox(photo)}
                          className={`group relative nr-frame overflow-hidden text-left cursor-zoom-in ${
                            isWide
                              ? "col-span-2 aspect-[16/9] lg:aspect-auto"
                              : "aspect-[4/3] lg:aspect-auto"
                          }`}
                        >
                          <img
                            src={photo.url}
                            alt={photo.alt}
                            loading="eager"
                            className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-[1.04] transition-transform duration-500"
                          />
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#171717]/75 via-[#171717]/25 to-transparent px-2.5 pb-2 pt-5 flex items-end justify-between font-mono text-[9.5px] uppercase tracking-[0.06em] text-[#ECEDE7]">
                            <span className="truncate">
                              0{idx + 1} / {photo.category.split(" ")[0]}
                            </span>
                            <span className="opacity-75 group-hover:opacity-100">↗</span>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>
              </section>
            )}

            {/* ==================== TAB 1: OVERVIEW & HOST ==================== */}
            {activeTab === "overview" && (sec.overview || sec.host) && (
              <section className="nr-container h-full py-5 lg:py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {/* Left: SEO Story + Highlights */}
                {sec.overview && (
                  <div
                    className={`${
                      sec.host ? "lg:col-span-7" : "lg:col-span-12"
                    } flex flex-col justify-between gap-4 min-h-0`}
                  >
                    <div className="space-y-3">
                      <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#171717]/50">
                        01 / ARCHITECTURAL DESCRIPTION &amp; STORY
                      </p>
                      <h2 className="nr-h2 text-[22px] md:text-[28px]">
                        {property.overviewHeading}
                      </h2>
                      <div className="space-y-2.5 font-mono text-[12px] leading-[1.66] text-[#171717]/85">
                        {property.editorialStory.map((para, idx) => (
                          <p key={idx}>{para}</p>
                        ))}
                      </div>
                    </div>

                    <div
                      className={`grid ${
                        sec.host
                          ? "grid-cols-1 sm:grid-cols-2"
                          : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
                      } gap-3 font-mono`}
                    >
                      {property.highlights.map((h) => (
                        <div key={h.label} className="border border-[#171717] p-3.5 space-y-1">
                          <span className="block text-[9px] uppercase tracking-[0.08em] text-[#171717]/50">
                            {h.label}
                          </span>
                          <p className="font-display text-[13.5px] uppercase text-[#171717]">
                            {h.value}
                          </p>
                          <p className="text-[11px] leading-[1.45] text-[#171717]/75">
                            {h.detail}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Right: Meet Your Host Editorial Card */}
                {sec.host && (
                  <div
                    className={`${
                      sec.overview ? "lg:col-span-5" : "lg:col-span-8 lg:col-start-3"
                    } border border-[#171717] p-5 flex flex-col justify-between gap-4 font-mono`}
                  >
                    <div className="grid grid-cols-12 gap-4 items-start">
                      <div className="col-span-5 nr-frame aspect-[3/4] overflow-hidden">
                        <img
                          src={property.host.avatarUrl}
                          alt={`${property.host.name} — personal host at ${property.name}`}
                          className="w-full h-full object-cover object-top"
                        />
                      </div>
                      <div className="col-span-7 space-y-2">
                        <span className="block text-[9.5px] uppercase tracking-[0.08em] text-[#171717]/50">
                          PERSONAL HOST
                        </span>
                        <h3 className="nr-h2 text-[20px]">
                          {property.host.name.toUpperCase()}
                        </h3>
                        <p className="text-[11px] text-[#171717]/65">
                          {property.host.role}
                        </p>
                        <ul className="pt-2 border-t border-[#171717]/25 space-y-1.5 text-[11px]">
                          <li>Superhost since {property.host.superhostSince}</li>
                          <li>Replies {property.host.responseTime.toLowerCase()}</li>
                          <li>{property.host.languages.join(" · ")}</li>
                        </ul>
                      </div>
                    </div>

                    <div className="space-y-2 text-[11.5px] leading-[1.6] text-[#171717]/80 border-t border-[#171717]/20 pt-3">
                      <p>{property.host.bio}</p>
                      <p className="italic text-[#171717]/65">&ldquo;{property.host.note}&rdquo;</p>
                    </div>

                    <div className="flex flex-wrap gap-2.5 pt-1">
                      <PillButton
                        variant="dark"
                        onClick={() => setBookingOpen(true)}
                        className="!px-4 !py-2 !text-[10px]"
                      >
                        MESSAGE &amp; BOOK DIRECT
                      </PillButton>
                      {sec.nearby && (
                        <PillButton
                          variant="outline"
                          onClick={() => selectTab("nearby")}
                          className="!px-4 !py-2 !text-[10px]"
                        >
                          HOST&apos;S LOCAL GUIDE →
                        </PillButton>
                      )}
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* ==================== TAB 2: SPACES & SUITES (2x2 Zero-Scroll Grid) ==================== */}
            {activeTab === "spaces" && (
              <section className="nr-container h-full py-5 lg:py-6 flex flex-col gap-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2 shrink-0">
                  <h2 className="nr-h2 text-[22px] md:text-[26px]">
                    SPACES &amp; SLEEPING ARRANGEMENTS
                  </h2>
                  <span className="font-mono text-[11px] text-[#171717]/65">
                    {property.areaSqm} m² Private · {property.bedrooms} Suites · {property.beds} Beds · {property.bathrooms} Baths
                  </span>
                </div>

                <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 lg:grid-rows-2 gap-4">
                  {property.spaces.map((space) => (
                    <article
                      key={space.id}
                      className="border border-[#171717] bg-[#ECEDE7] grid grid-cols-1 sm:grid-cols-12 overflow-hidden lg:min-h-0"
                    >
                      <div className="aspect-[16/10] sm:aspect-auto sm:col-span-5 relative overflow-hidden border-b sm:border-b-0 sm:border-r border-[#171717] bg-[#E3E4DD]">
                        <img
                          src={space.image}
                          alt={space.alt}
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                      </div>
                      <div className="sm:col-span-7 p-3.5 sm:p-4 flex flex-col justify-between gap-3 font-mono">
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[9px] uppercase tracking-[0.06em] text-[#171717]/55">
                            <span>{space.subtitle}</span>
                            <span className="shrink-0">{space.capacity}</span>
                          </div>
                          <h3 className="font-display text-[14px] uppercase tracking-[0.01em] mt-1">
                            {space.name}
                          </h3>
                          <p className="text-[11px] font-bold mt-1">{space.beds}</p>
                        </div>

                        <ul className="space-y-1.5 border-t border-[#171717]/20 pt-2.5 text-[11px] leading-[1.42] text-[#171717]/80">
                          {space.highlights.map((hl) => (
                            <li key={hl} className="flex items-start gap-2">
                              <span className="mt-[5px] w-[3.5px] h-[3.5px] rounded-full bg-[#171717] shrink-0" />
                              <span>{hl}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {/* ==================== TAB 3: AMENITIES & INFRASTRUCTURE ==================== */}
            {activeTab === "amenities" && (
              <section className="nr-container h-full py-5 lg:py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                <div className="lg:col-span-8 flex flex-col justify-between gap-4">
                  <div className="flex items-baseline justify-between gap-4 shrink-0">
                    <h2 className="nr-h2 text-[22px] md:text-[26px]">
                      AMENITIES &amp; INFRASTRUCTURE
                    </h2>
                    <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[#4C9A4A]">
                      Solar UPS · 250 Mbps + Starlink
                    </span>
                  </div>

                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 font-mono">
                    {property.amenities.map((group, idx) => (
                      <div key={group.title} className="border-t border-[#171717] pt-3">
                        <h3 className="font-display text-[13px] uppercase tracking-[0.03em] mb-2">
                          0{idx + 1} / {group.title}
                        </h3>
                        <ul className="divide-y divide-[#171717]/15">
                          {group.items.map((item) => (
                            <li
                              key={item}
                              className="py-2 flex items-start gap-2 text-[11.5px] leading-[1.45] text-[#171717]/85"
                            >
                              <span className="mt-[6px] w-[3.5px] h-[3.5px] rounded-full bg-[#171717] shrink-0" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-4 grid grid-rows-2 gap-4 min-h-[360px] lg:min-h-0">
                  {property.amenityShowcaseImages.slice(0, 2).map((imgItem, idx) => (
                    <div key={`${imgItem.url}-${idx}`} className="nr-frame overflow-hidden flex flex-col">
                      <div className="flex-1 relative overflow-hidden">
                        <img
                          src={imgItem.url}
                          alt={imgItem.alt}
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                      </div>
                      <div className="px-3 py-2 border-t border-[#171717] font-mono text-[10px] uppercase tracking-[0.05em] flex justify-between shrink-0">
                        <span>{imgItem.label}</span>
                        <span className={idx === 0 ? "text-[#4C9A4A]" : ""}>
                          {imgItem.badge}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* ==================== TAB 4: GALLERY (Zero-Scroll Interactive Split Viewer) ==================== */}
            {activeTab === "gallery" && (
              <section className="nr-container h-full py-5 lg:py-6 flex flex-col gap-3.5 lg:gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2.5 shrink-0 font-mono">
                  <h2 className="nr-h2 text-[19px] sm:text-[22px] md:text-[24px]">
                    PHOTOGRAPH ARCHIVE ({filteredGallery.length})
                  </h2>
                  <div className="flex flex-wrap items-center gap-x-3.5 sm:gap-x-5 gap-y-1.5 text-[10.5px] sm:text-[11px]">
                    {activeGalleryFilters.map((cat) => {
                      const active = galleryFilter === cat
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setGalleryFilter(cat)
                            setActiveGalleryIdx(0)
                          }}
                          className={`inline-flex items-center gap-1.5 cursor-pointer ${
                            active
                              ? "text-[#171717] font-bold"
                              : "text-[#171717]/45 hover:text-[#171717]"
                          }`}
                        >
                          {active && (
                            <span className="w-[4px] h-[4px] rounded-full bg-[#171717]" />
                          )}
                          <span>{cat}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-stretch">
                  {/* Left: Large Active Frame */}
                  <div className="lg:col-span-8 nr-frame overflow-hidden flex flex-col lg:min-h-0">
                    <div className="aspect-[4/3] lg:aspect-auto lg:flex-1 relative overflow-hidden bg-[#171717]">
                      <img
                        src={currentGalleryPhoto.url}
                        alt={currentGalleryPhoto.alt}
                        onClick={() => openPhotoInLightbox(currentGalleryPhoto)}
                        className={`absolute inset-0 w-full h-full object-cover cursor-zoom-in ${
                          currentGalleryPhoto.url.includes("host-portrait") ? "object-top" : "object-center"
                        }`}
                      />
                    </div>
                    <div className="px-3.5 sm:px-4 py-2.5 border-t border-[#171717] bg-[#ECEDE7] font-mono flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 shrink-0">
                      <div className="min-w-0 flex-1">
                        <span className="block sm:inline text-[9px] sm:text-[9.5px] uppercase tracking-[0.08em] text-[#171717]/50 sm:mr-2">
                          {String(safeGalleryIdx + 1).padStart(2, "0")}/
                          {String(filteredGallery.length).padStart(2, "0")} ·{" "}
                          {currentGalleryPhoto.category}
                        </span>
                        <p className="text-[11px] sm:text-[11.5px] leading-snug text-[#171717] sm:inline">
                          {currentGalleryPhoto.caption}
                        </p>
                      </div>
                      <div className="flex items-center justify-end gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveGalleryIdx(
                              (safeGalleryIdx - 1 + filteredGallery.length) %
                                filteredGallery.length
                            )
                          }
                          aria-label="Previous gallery photo"
                          className="w-8 h-7 sm:h-6 rounded-full border border-[#171717] hover:bg-[#171717] hover:text-[#ECEDE7] text-[11px] cursor-pointer"
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveGalleryIdx(
                              (safeGalleryIdx + 1) % filteredGallery.length
                            )
                          }
                          aria-label="Next gallery photo"
                          className="w-8 h-7 sm:h-6 rounded-full border border-[#171717] hover:bg-[#171717] hover:text-[#ECEDE7] text-[11px] cursor-pointer"
                        >
                          →
                        </button>
                        <button
                          type="button"
                          onClick={() => openPhotoInLightbox(currentGalleryPhoto)}
                          className="px-3 sm:px-2.5 h-7 sm:h-6 rounded-full border border-[#171717] hover:bg-[#171717] hover:text-[#ECEDE7] text-[9.5px] uppercase tracking-[0.06em] cursor-pointer"
                        >
                          FULL ↗
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Right: 2-Col Framed Thumbnail Grid (Proper 4:3 on Mobile, 2x5 on Desktop!) */}
                  <div className="lg:col-span-4 grid grid-cols-2 lg:grid-rows-5 gap-2.5 lg:min-h-0">
                    {filteredGallery.slice(0, 10).map((photo, idx) => {
                      const isActive = idx === safeGalleryIdx
                      return (
                        <button
                          key={photo.id}
                          type="button"
                          onClick={() => setActiveGalleryIdx(idx)}
                          className={`relative aspect-[4/3] lg:aspect-auto overflow-hidden border transition-opacity cursor-pointer ${
                            isActive
                              ? "border-[#171717] opacity-100"
                              : "border-[#171717]/30 opacity-65 hover:opacity-100"
                          }`}
                        >
                          <img
                            src={photo.url}
                            alt={photo.alt}
                            className={`absolute inset-0 w-full h-full object-cover ${
                              photo.url.includes("host-portrait") ? "object-top" : "object-center"
                            }`}
                          />
                          <span className="absolute bottom-1 left-1 px-1.5 py-0.5 bg-[#ECEDE7]/90 font-mono text-[8.5px] uppercase text-[#171717]">
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              </section>
            )}

            {/* ==================== TAB 5: LOCATION & INTERACTIVE MAP ==================== */}
            {activeTab === "location" && (
              <section className="nr-container h-full py-5 lg:py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                <div className="lg:col-span-8 min-h-[380px] lg:min-h-0">
                  <EdenMap
                    propertyLat={property.lat}
                    propertyLng={property.lng}
                    propertyName={property.name}
                    locationLabel={property.locationLabel}
                    places={property.nearby}
                    selectedPlaceId={selectedPlaceId}
                    onSelectPlace={setSelectedPlaceId}
                    heightClass="h-full min-h-[380px]"
                  />
                </div>

                <div className="lg:col-span-4 flex flex-col justify-between gap-4 font-mono">
                  <div className="space-y-2.5">
                    <p className="text-[10px] uppercase tracking-[0.08em] text-[#171717]/50">
                      NEIGHBORHOOD &amp; ACCESS
                    </p>
                    <h2 className="nr-h2 text-[22px] md:text-[26px]">
                      {property.neighborhoodTitle}
                    </h2>
                    <p className="text-[12px] leading-[1.65] text-[#171717]/80">
                      {property.neighborhoodDescription}
                    </p>
                  </div>

                  <ul className="border-t border-[#171717] text-[11.5px]">
                    {property.travelTimes.map((row) => (
                      <li
                        key={row.place}
                        className="py-2.5 border-b border-[#171717]/25 flex items-center justify-between gap-3"
                      >
                        <span className="text-[#171717]/80">{row.place}</span>
                        <span className="font-bold shrink-0">{row.time}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="border border-[#171717] p-4 space-y-2 text-[11px]">
                    <p className="font-display text-[12px] uppercase tracking-[0.04em]">
                      {property.arrivalTitle}
                    </p>
                    <p className="text-[#171717]/75 leading-relaxed">
                      {property.arrivalNote}
                    </p>
                  </div>
                </div>
              </section>
            )}

            {/* ==================== TAB 6: WHAT'S NEAR (Local Guide + Synced Map) ==================== */}
            {activeTab === "nearby" && (
              <section className="nr-container h-full py-5 lg:py-6 flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3 shrink-0 font-mono">
                  <h2 className="nr-h2 text-[20px] md:text-[24px]">
                    WHAT&apos;S NEAR EDEN
                  </h2>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px]">
                    {NEARBY_FILTERS.map((cat) => {
                      const active = nearbyFilter === cat
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setNearbyFilter(cat)
                            setSelectedPlaceId(null)
                          }}
                          className={`inline-flex items-center gap-1.5 cursor-pointer ${
                            active
                              ? "text-[#171717] font-bold"
                              : "text-[#171717]/45 hover:text-[#171717]"
                          }`}
                        >
                          {active && (
                            <span className="w-[4px] h-[4px] rounded-full bg-[#171717]" />
                          )}
                          <span>{cat}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                  {/* Left: Compact 2-Column Place Grid (All 8 Fit Without Scrolling!) */}
                  <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-2.5 content-start font-mono">
                    {filteredNearby.map((place) => {
                      const num =
                        property.nearby.findIndex((p) => p.id === place.id) + 1
                      const isSelected = selectedPlaceId === place.id
                      return (
                        <button
                          key={place.id}
                          type="button"
                          onClick={() =>
                            setSelectedPlaceId(isSelected ? null : place.id)
                          }
                          className={`text-left border p-3 transition-colors cursor-pointer flex flex-col justify-between gap-1.5 ${
                            isSelected
                              ? "bg-[#171717] text-[#ECEDE7] border-[#171717]"
                              : "bg-[#ECEDE7] text-[#171717] border-[#171717]/35 hover:border-[#171717]"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-[9.5px] uppercase tracking-[0.06em] opacity-60">
                              {String(num).padStart(2, "0")} · {place.category}
                            </span>
                            <span className="text-[9.5px] uppercase px-1.5 py-0.5 border border-current/35 shrink-0">
                              {place.travelTime} {place.travelMode}
                            </span>
                          </div>
                          <h3 className="font-display text-[13px] uppercase leading-snug">
                            {place.name}
                          </h3>
                          <p className="text-[10.5px] leading-[1.45] opacity-80 line-clamp-2">
                            {place.hostTip}
                          </p>
                        </button>
                      )
                    })}
                  </div>

                  {/* Right: Synchronized Live Map + Active Tip */}
                  <div className="lg:col-span-5 flex flex-col gap-2.5 min-h-[340px] lg:min-h-0">
                    <div className="flex-1 min-h-0">
                      <EdenMap
                        propertyLat={property.lat}
                        propertyLng={property.lng}
                        propertyName={property.name}
                        locationLabel={property.locationLabel}
                        places={property.nearby}
                        selectedPlaceId={selectedPlaceId}
                        onSelectPlace={setSelectedPlaceId}
                        heightClass="h-full min-h-[300px]"
                      />
                    </div>
                    <div className="border border-[#171717] px-3.5 py-2.5 font-mono text-[11px] shrink-0">
                      {activePlace ? (
                        <>
                          <span className="font-bold uppercase">
                            {activePlace.name} ({activePlace.travelTime} {activePlace.travelMode}):
                          </span>{" "}
                          <span className="text-[#171717]/80">{activePlace.hostTip}</span>
                        </>
                      ) : (
                        <span className="text-[#171717]/65">
                          Select any neighborhood spot to highlight its route &amp; host tip on the map.
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* ==================== TAB 7: RATES, RULES & FAQ ==================== */}
            {activeTab === "rates" && (
              <section className="nr-container h-full py-5 lg:py-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch font-mono">
                {/* Left: Seasonal Rates + House Rules */}
                <div className="lg:col-span-6 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="nr-h2 text-[22px]">DIRECT RATES</h2>
                        {activeOffer && (
                          <span className="px-2 py-0.5 bg-[#4C9A4A] text-[#ECEDE7] text-[9px] uppercase tracking-[0.06em]">
                            {activeOffer.badge} · {activeOffer.offer.title}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setBookingOpen(true)}
                        className="text-[10.5px] uppercase tracking-[0.06em] underline cursor-pointer"
                      >
                        {hasPromoCodes ? "Calculate & Apply Code →" : "Calculate Stay →"}
                      </button>
                    </div>
                    <div className="border-t border-[#171717]">
                      <div className="grid grid-cols-4 py-1.5 border-b border-[#171717] text-[9.5px] uppercase tracking-[0.08em] text-[#171717]/55">
                        <span className="col-span-2">Season</span>
                        <span>Direct ({displayCurrency.toUpperCase()})</span>
                        <span>Airbnb Est.</span>
                      </div>
                      {property.seasonalRates.map((rate) => {
                        const directTzs = resolveTzsAmount(
                          rate.directNightlyUsd,
                          rate.directNightlyTzs,
                          property.usdToTzsRate,
                          property.autoConvertCurrency
                        )
                        const airbnbTzs = resolveTzsAmount(
                          rate.airbnbNightlyUsd,
                          rate.airbnbNightlyTzs,
                          property.usdToTzsRate,
                          property.autoConvertCurrency
                        )
                        const offerCalc = activeOffer
                          ? computePromotionDiscount(
                              activeOffer.offer,
                              rate.directNightlyUsd,
                              directTzs,
                              property.usdToTzsRate
                            )
                          : null
                        return (
                          <div
                            key={rate.season}
                            className="grid grid-cols-4 py-2 border-b border-[#171717]/20 items-center text-[11px] sm:text-[11.5px]"
                          >
                            <div className="col-span-2 pr-2">
                              <p className="font-bold">{rate.season}</p>
                              <p className="text-[9.5px] text-[#171717]/55">
                                {rate.months} · Min {rate.minNights} nt
                              </p>
                            </div>
                            <div className="pr-1">
                              {offerCalc && (offerCalc.discountUsd > 0 || offerCalc.discountTzs > 0) ? (
                                <div className="flex flex-col leading-tight">
                                  <span className="text-[9.5px] text-[#171717]/40 line-through">
                                    {formatActivePrice(rate.directNightlyUsd, directTzs, displayCurrency, { compactTzs: true })}
                                  </span>
                                  <span className="font-bold text-[#4C9A4A]">
                                    {formatActivePrice(offerCalc.finalUsd, offerCalc.finalTzs, displayCurrency, { compactTzs: true })}/nt
                                  </span>
                                </div>
                              ) : (
                                <span className="font-bold">
                                  {formatActivePrice(rate.directNightlyUsd, directTzs, displayCurrency, { compactTzs: true })}/nt
                                </span>
                              )}
                            </div>
                            <span className="text-[#171717]/45 line-through text-[10.5px]">
                              {formatActivePrice(
                                rate.airbnbNightlyUsd,
                                airbnbTzs || usdToTzs(rate.airbnbNightlyUsd, property.usdToTzsRate),
                                displayCurrency,
                                { compactTzs: true }
                              )}/nt
                            </span>
                          </div>
                        )
                      })}
                    </div>
                    <p className="text-[10px] text-[#4C9A4A]">
                      Cleaning fee {cleaningFeeFormatted} once · {property.weeklyDiscountPct}% off 7+ nights
                      {property.freeTransferMinNights > 0
                        ? ` · Free airport transfer on ${property.freeTransferMinNights}+ nights.`
                        : "."}
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <h3 className="nr-h2 text-[17px]">HOUSE RULES</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                      {property.houseRules.map((rule) => (
                        <div
                          key={rule.title}
                          className="border border-[#171717]/30 p-3 space-y-1"
                        >
                          <p className="font-display text-[11.5px] uppercase tracking-[0.03em]">
                            {rule.title}
                          </p>
                          <p className="text-[#171717]/75 leading-[1.48]">
                            {rule.detail}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right: Interactive FAQ Accordion */}
                <div className="lg:col-span-6 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <h2 className="nr-h2 text-[22px]">
                      FREQUENTLY ASKED QUESTIONS
                    </h2>
                    <EditorialAccordion
                      defaultOpenIndex={0}
                      items={property.faqs.map((f) => ({
                        title: f.q,
                        content: f.a,
                      }))}
                    />
                  </div>

                  <div className="border border-[#171717] p-4 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-[11.5px] text-[#171717]/80">
                      Have a specific question for {property.host.name}?
                    </p>
                    <PillButton
                      variant="dark"
                      onClick={() => setBookingOpen(true)}
                      className="!px-4 !py-2 !text-[10px]"
                    >
                      INQUIRE DIRECTLY
                    </PillButton>
                  </div>
                </div>
              </section>
            )}

            {/* ==================== TAB 8: REVIEWS ==================== */}
            {activeTab === "reviews" && (
              <section className="nr-container h-full py-5 lg:py-6 flex flex-col justify-between gap-5 font-mono">
                <div className="border-b border-[#171717] pb-4 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center shrink-0">
                  <div className="lg:col-span-4 flex items-baseline gap-3">
                    <span className="font-display text-[40px] leading-none">
                      {property.rating}
                    </span>
                    <div className="text-[11px] text-[#171717]/65 leading-snug">
                      <p className="font-bold text-[#171717]">
                        VERIFIED GUEST RATING
                      </p>
                      <p>{property.reviewCount} Stays · Top 1% Masaki</p>
                    </div>
                  </div>

                  <div className="lg:col-span-8 grid grid-cols-3 sm:grid-cols-6 gap-3">
                    {property.ratingBreakdown.map((item) => (
                      <div key={item.label} className="space-y-1">
                        <div className="flex justify-between text-[10px]">
                          <span className="text-[#171717]/65 truncate">
                            {item.label}
                          </span>
                          <span className="font-bold">{item.score.toFixed(1)}</span>
                        </div>
                        <div className="w-full h-[2px] bg-[#171717]/15">
                          <div
                            className="h-full bg-[#171717]"
                            style={{ width: `${(item.score / 5) * 100}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {property.reviews.length > 0 ? (
                  <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 lg:grid-rows-2 gap-4">
                    {property.reviews.map((rev) => (
                      <article
                        key={rev.id}
                        className="border border-[#171717] p-5 flex flex-col justify-between gap-3"
                      >
                        <p className="text-[12px] leading-[1.68] text-[#171717]/85">
                          &ldquo;{rev.quote}&rdquo;
                        </p>
                        <div className="border-t border-[#171717]/20 pt-3 flex items-center justify-between text-[11px]">
                          <div>
                            <p className="font-bold">{rev.guestName}</p>
                            <p className="text-[#171717]/55 text-[10px]">
                              {rev.guestOrigin} · {rev.stayMonth}
                            </p>
                          </div>
                          <span className="font-bold">★ {rev.rating.toFixed(1)}</span>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="flex-1 flex items-center justify-center border border-[#171717]/30 p-8 text-center text-[12px] text-[#171717]/65">
                    Guest reviews will appear here after stays are completed and published.
                  </div>
                )}
              </section>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* =====================================================================
          4. MICRO DARK STATUS FOOTER (34px)
         ===================================================================== */}
      <footer className="min-h-[36px] py-1.5 lg:py-0 lg:h-[34px] shrink-0 w-full bg-[#171717] text-[#ECEDE7] font-mono text-[9.5px] sm:text-[10px] tracking-[0.05em]">
        <div className="nr-container h-full flex items-center justify-between gap-2.5 sm:gap-4">
          <span className="hidden sm:inline truncate opacity-75">
            {property.footerNote}
          </span>
          <span className="sm:hidden opacity-75 shrink-0">
            © {property.name}
          </span>
          <span className="hidden md:inline opacity-60">
            CHECK-IN {property.checkInTime} · CHECK-OUT {property.checkOutTime}
            {sec.host ? ` · HOST: ${property.host.name.toUpperCase()}` : ""}
          </span>
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <Link
              href="/admin"
              className="hover:underline opacity-65 hover:opacity-100"
            >
              ADMIN
            </Link>
            <a
              href={property.airbnbUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:underline opacity-85 hover:opacity-100"
            >
              AIRBNB ↗
            </a>
            <button
              type="button"
              onClick={() => setBookingOpen(true)}
              className="hover:underline uppercase cursor-pointer"
            >
              BOOK DIRECT ↗
            </button>
          </div>
        </div>
      </footer>

      {/* =====================================================================
          FULL-SCREEN GALLERY LIGHTBOX
         ===================================================================== */}
      {activeLightboxPhoto && lightboxIndex !== null && (
        <div
          className="fixed inset-0 z-[130] bg-[#171717]/90 flex items-center justify-center p-4 md:p-8"
          onClick={() => setLightboxIndex(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Gallery image viewer"
        >
          <div
            className="relative max-w-4xl w-full bg-[#ECEDE7] border border-[#171717] p-3 md:p-4 font-mono"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="Close lightbox"
              className="absolute top-5 right-5 z-10 w-9 h-9 rounded-full bg-[#171717] text-[#ECEDE7] flex items-center justify-center text-[16px] cursor-pointer hover:opacity-80"
            >
              ×
            </button>

            <div className="w-full max-h-[75vh] overflow-hidden bg-[#171717] flex items-center justify-center">
              <img
                src={activeLightboxPhoto.url}
                alt={activeLightboxPhoto.alt}
                className="w-full max-h-[75vh] object-contain"
              />
            </div>

            <div className="pt-3.5 px-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[11.5px] text-[#171717]">
              <div>
                <span className="text-[10px] uppercase tracking-[0.08em] text-[#171717]/50 block">
                  {String(lightboxIndex + 1).padStart(2, "0")} /{" "}
                  {String(property.gallery.length).padStart(2, "0")} ·{" "}
                  {activeLightboxPhoto.category}
                </span>
                <p className="mt-0.5">{activeLightboxPhoto.caption}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex(
                      (lightboxIndex - 1 + property.gallery.length) %
                        property.gallery.length
                    )
                  }
                  className="w-10 h-7 rounded-full border border-[#171717] hover:bg-[#171717] hover:text-[#ECEDE7] transition-colors cursor-pointer"
                  aria-label="Previous photo"
                >
                  ←
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex((lightboxIndex + 1) % property.gallery.length)
                  }
                  className="w-10 h-7 rounded-full border border-[#171717] hover:bg-[#171717] hover:text-[#ECEDE7] transition-colors cursor-pointer"
                  aria-label="Next photo"
                >
                  →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          DIRECT BOOKING & AIRBNB INQUIRY SLIDE-OVER DRAWER
         ===================================================================== */}
      <BookingDrawer
        isOpen={bookingOpen}
        onClose={() => setBookingOpen(false)}
        property={property}
      />
    </div>
  )
}
