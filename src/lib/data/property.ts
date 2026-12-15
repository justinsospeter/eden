import { cache } from "react"
import { getSupabasePublicClient, isSupabaseConfigured } from "../supabase/server"
import { isLiveMode } from "../config/app-mode"
import {
  DEFAULT_USD_TO_TZS_RATE,
  resolveTzsAmount,
  sanitizeExchangeRate,
  type PriceDisplayMode,
  type PromotionItem,
} from "../pricing/currency"

export type { PriceDisplayMode, PromotionItem }

export type SpaceCategory =
  | "Exterior & Pool"
  | "Living & Dining"
  | "Bedrooms"
  | "Bath & Wellness"
  | "Workspace & Details"

export type GalleryPhoto = {
  id: string
  url: string
  alt: string
  caption: string
  category: SpaceCategory
  isHero?: boolean
  position?: number
}

export type SpaceRoom = {
  id: string
  name: string
  subtitle: string
  beds: string
  capacity: string
  highlights: string[]
  image: string
  alt: string
}

export type AmenityGroup = {
  title: string
  items: string[]
}

export type AmenityShowcaseImage = {
  url: string
  alt: string
  label: string
  badge: string
}

export type TravelTimeItem = {
  place: string
  time: string
}

export type NearbyCategory =
  | "Dining & Coffee"
  | "Beaches & Nature"
  | "Culture & Markets"
  | "Wellness & Nightlife"

export type NearbyPlace = {
  id: string
  name: string
  category: NearbyCategory
  travelTime: string
  travelMode: "walk" | "drive" | "boat"
  lat: number
  lng: number
  hostTip: string
  position?: number
}

export type GuestReview = {
  id: string
  guestName: string
  guestOrigin: string
  stayMonth: string
  rating: number
  quote: string
  isPublished?: boolean
}

export type SeasonalRate = {
  season: string
  months: string
  directNightlyUsd: number
  airbnbNightlyUsd: number
  directNightlyTzs?: number | null
  airbnbNightlyTzs?: number | null
  minNights: number
}

export type BlockedDateRange = {
  id: string
  startDate: string
  endDate: string
  reason: "booked" | "owner" | "maintenance" | "airbnb_sync"
  label?: string | null
  bookingId?: string | null
}

export type RateOverrideRange = {
  id: string
  startDate: string
  endDate: string
  nightlyRateUsd: number
  nightlyRateTzs?: number | null
  label: string
}

export type PublishedSections = {
  overview: boolean
  host: boolean
  spaces: boolean
  amenities: boolean
  gallery: boolean
  location: boolean
  nearby: boolean
  rates: boolean
  reviews: boolean
}

export const DEFAULT_PUBLISHED_SECTIONS: PublishedSections = {
  overview: true,
  host: true,
  spaces: true,
  amenities: true,
  gallery: true,
  location: true,
  nearby: true,
  rates: true,
  reviews: true,
}

export type EdenProperty = {
  id: string
  slug: string
  name: string
  tagline: string
  homeEyebrow: string
  homeIntro: string
  stampText: string
  locationLabel: string
  city: string
  country: string
  lat: number
  lng: number
  nightlyRateUsd: number
  nightlyRateTzs: number
  cleaningFeeUsd: number
  cleaningFeeTzs: number
  priceDisplayMode: PriceDisplayMode
  usdToTzsRate: number
  autoConvertCurrency: boolean
  directDiscountPct: number
  weeklyDiscountPct: number
  freeTransferMinNights: number
  maxGuests: number
  bedrooms: number
  beds: number
  bathrooms: number
  wifiMbps: number
  areaSqm: number
  checkInTime: string
  checkOutTime: string
  minNights: number
  rating: number
  reviewCount: number
  airbnbUrl: string
  whatsappNumber: string
  hostEmail: string
  host: {
    name: string
    role: string
    superhostSince: string
    responseTime: string
    languages: string[]
    avatarUrl: string
    bio: string
    note: string
  }
  seoTitle: string
  seoDescription: string
  seoKeywords: string[]
  overviewHeading: string
  editorialIntro: string
  editorialStory: string[]
  highlights: { label: string; value: string; detail: string }[]
  heroBwImage: string
  heroMainImage: string
  gallery: GalleryPhoto[]
  spaces: SpaceRoom[]
  amenities: AmenityGroup[]
  amenityShowcaseImages: AmenityShowcaseImage[]
  nearby: NearbyPlace[]
  seasonalRates: SeasonalRate[]
  houseRules: { title: string; detail: string }[]
  faqs: { q: string; a: string }[]
  reviews: GuestReview[]
  ratingBreakdown: { label: string; score: number }[]
  neighborhoodTitle: string
  neighborhoodDescription: string
  travelTimes: TravelTimeItem[]
  arrivalTitle: string
  arrivalNote: string
  footerNote: string
  icalImportUrl: string | null
  isPublished: boolean
  publishedSections: PublishedSections
  blockedDates: BlockedDateRange[]
  rateOverrides: RateOverrideRange[]
  promotions: PromotionItem[]
  supabaseConnected: boolean
}

export const DEFAULT_EDEN_PROPERTY: EdenProperty = {
  id: "eden-masaki-default",
  slug: "eden-masaki",
  name: "EDEN",
  tagline: "A QUIET SANCTUARY BY THE INDIAN OCEAN",
  homeEyebrow: "Personal Host Villa · 6 Guests · 3 Suites · 250 Mbps",
  homeIntro:
    "Limewashed arches, honed travertine stone, a private saltwater plunge pool, and a sunset ocean terrace — hosted personally in Masaki.",
  stampText: "Hosted with care · Book direct · ",
  locationLabel: "Masaki Peninsula · Dar es Salaam, Tanzania",
  city: "Dar es Salaam",
  country: "Tanzania",
  lat: -6.7518,
  lng: 39.2794,
  nightlyRateUsd: 240,
  nightlyRateTzs: 648000,
  cleaningFeeUsd: 45,
  cleaningFeeTzs: 121500,
  priceDisplayMode: "usd",
  usdToTzsRate: DEFAULT_USD_TO_TZS_RATE,
  autoConvertCurrency: true,
  directDiscountPct: 12,
  weeklyDiscountPct: 8,
  freeTransferMinNights: 5,
  maxGuests: 6,
  bedrooms: 3,
  beds: 4,
  bathrooms: 3.5,
  wifiMbps: 250,
  areaSqm: 310,
  checkInTime: "15:00",
  checkOutTime: "11:00",
  minNights: 2,
  rating: 4.96,
  reviewCount: 84,
  airbnbUrl: process.env.NEXT_PUBLIC_AIRBNB_URL || "https://www.airbnb.com/",
  whatsappNumber: (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "255754000000").replace(/\D/g, ""),
  hostEmail: "hello@edenmasaki.com",
  host: {
    name: "Baraka Mushi",
    role: "Personal Host & Architectural Designer",
    superhostSince: "2021",
    responseTime: "Under 45 mins",
    languages: ["English", "Swahili"],
    avatarUrl: "/images/eden/host-portrait.jpg",
    bio: "I restored Eden over eighteen months with local coastal masons, teak joiners, and textile weavers from Bagamoyo and Zanzibar. Hosting personally means no lockbox guesswork or generic agencies — just thoughtful preparation, fresh Tanzanian peaberry coffee waiting on the island, and honest local advice whenever you want it.",
    note: "Whether you are arriving after a Serengeti safari, working remotely for a month, or gathering family by the coast, Eden is prepared specifically for your rhythm.",
  },
  seoTitle: "EDEN | Private Architectural Villa in Masaki, Dar es Salaam",
  seoDescription:
    "Stay at Eden, a sunlit 3-bedroom limewashed architectural villa in Masaki Peninsula, Dar es Salaam featuring a private travertine plunge pool, golden-hour rooftop lounge, skylit soaking bath, and 250 Mbps fiber Wi-Fi. Book direct with your personal host and save 12% over Airbnb fees.",
  seoKeywords: [
    "Dar es Salaam Airbnb",
    "Masaki Peninsula private villa",
    "luxury Airbnb Dar es Salaam",
    "boutique villa Tanzania",
    "book direct vacation rental Masaki",
  ],
  overviewHeading: "DESIGNED FOR UNHURRIED COASTAL LIVING",
  editorialIntro:
    "Hand-trowelled limewash walls, honed travertine stone, and tall teak doors that fold completely open to salt-scented tropical palms. Eden is a private three-suite architectural residence crafted for unhurried mornings, effortless remote work, and warm coastal evenings.",
  editorialStory: [
    "Tucked down a quiet, tree-lined cul-de-sac on the Masaki Peninsula — five minutes on foot from Coco Beach and Dar es Salaam's finest cafés — Eden was conceived as an antidote to anonymous glass hotels. Every surface is tactile and grounded: hand-carved East African teak, raw Belgian and coastal linen, unlacquered brass, and shaded travertine that stays naturally cool beneath bare feet.",
    "At the heart of the house sits a walled plunge-pool courtyard framed by mature olive and palm trees, giving complete privacy from morning espresso to late-night swims. Upstairs, an open timber-pergola rooftop lounge catches the evening Indian Ocean breeze at golden hour.",
    "Engineered for modern travellers and extended stays, Eden pairs slow living with serious infrastructure: symmetrical 250 Mbps fiber internet with automatic Starlink failover, full silent solar-inverter backup power, triple-stage UV drinking water filtration, and discreet 24/7 perimeter security.",
  ],
  highlights: [
    {
      label: "Private Plunge Pool",
      value: "Saltwater & Shaded",
      detail: "Walled travertine courtyard with teak loungers and outdoor rain shower.",
    },
    {
      label: "Remote-Work Ready",
      value: "250 Mbps Fiber",
      detail: "Dedicated sunlit teak writing desk, Starlink backup, and full solar UPS.",
    },
    {
      label: "Book Direct Savings",
      value: "Save 12% vs. Airbnb",
      detail: "Zero third-party service fees plus complimentary airport transfer on 5+ nights.",
    },
    {
      label: "Self or Hosted Check-In",
      value: "Flexible Arrival",
      detail: "Personal welcome by Baraka or seamless smart-keypad entry for late flights.",
    },
  ],
  heroBwImage: "/images/eden/hero-bw.jpg",
  heroMainImage: "/images/eden/hero-pool.jpg",
  gallery: [
    {
      id: "g-pool",
      url: "/images/eden/hero-pool.jpg",
      alt: "Turquoise infinity plunge pool framed by hand-trowelled limewash walls, timber doorway, and Indian Ocean horizon",
      caption: "Infinity plunge pool & sunken lounge overlooking coastal trees and the ocean",
      category: "Exterior & Pool",
      isHero: true,
      position: 1,
    },
    {
      id: "g-living",
      url: "/images/eden/living-room.jpg",
      alt: "Open-air living and dining pavilion with folding timber doors opening to the pool terrace",
      caption: "Open-plan living pavilion with folding timber doors to the ocean veranda",
      category: "Living & Dining",
      isHero: true,
      position: 2,
    },
    {
      id: "g-primary",
      url: "/images/eden/primary-suite.jpg",
      alt: "Sunlit primary king suite with sheer white canopy net, carved coastal daybed, and louvered shutters",
      caption: "Suite 01 — Canopy King Suite with carved Swahili daybed & ocean shutters",
      category: "Bedrooms",
      isHero: true,
      position: 3,
    },
    {
      id: "g-kitchen",
      url: "/images/eden/kitchen-dining.jpg",
      alt: "Long solid timber dining table with cane chairs, scalloped limewash walls, and woven palm pendant lights",
      caption: "Timber & cane dining pavilion beneath hand-woven palm pendant lanterns",
      category: "Living & Dining",
      isHero: true,
      position: 4,
    },
    {
      id: "g-rooftop",
      url: "/images/eden/rooftop-sunset.jpg",
      alt: "Twilight view from the upper terrace overlooking the illuminated infinity pool, sunken pit, and Indian Ocean",
      caption: "Dusk terrace overlooking the lit infinity pool, sunken lounge & Indian Ocean",
      category: "Exterior & Pool",
      isHero: true,
      position: 5,
    },
    {
      id: "g-bath",
      url: "/images/eden/spa-bath.jpg",
      alt: "Sunken limewash courtyard lounge and sculptural coastal gable pavilion with open timber doors",
      caption: "Sunken courtyard lounge & sculptural limewash pavilion in afternoon light",
      category: "Exterior & Pool",
      position: 6,
    },
    {
      id: "g-guest",
      url: "/images/eden/guest-suite.jpg",
      alt: "Garden suite with three arched openings overlooking a sunlit cactus courtyard, built-in daybed, and rattan chair",
      caption: "Suite 02 — Three-Arch Garden Suite opening onto the sunlit cactus courtyard",
      category: "Bedrooms",
      position: 7,
    },
    {
      id: "g-workspace",
      url: "/images/eden/workspace-nook.jpg",
      alt: "Sunlit writing desk and timber chair beside folding doors opening to a breezy coastal veranda",
      caption: "Ocean-breeze writing desk & shaded private veranda overlooking the palms",
      category: "Workspace & Details",
      position: 8,
    },
    {
      id: "g-arch",
      url: "/images/eden/hero-bw.jpg",
      alt: "Hand-trowelled limewash doorway with tall teak doors, woven lounge chair, and sunlit limestone stairs",
      caption: "Hand-trowelled plaster doorway, solid teak doors & sunlit limestone steps",
      category: "Exterior & Pool",
      position: 9,
    },
    {
      id: "g-host",
      url: "/images/eden/host-portrait.jpg",
      alt: "Personal host Baraka Mushi wearing a sand-linen Swahili tunic",
      caption: "Hosted personally by Baraka — tailored welcomes & local guidance",
      category: "Workspace & Details",
      position: 10,
    },
  ],
  spaces: [
    {
      id: "space-primary",
      name: "01 / PRIMARY COURTYARD SUITE",
      subtitle: "Ground floor · Pool & garden access",
      beds: "1 California King Bed (organic cotton-linen)",
      capacity: "2 Guests",
      highlights: [
        "Direct French doors to the plunge pool courtyard",
        "Skylit travertine en-suite with soaking tub & rainfall shower",
        "Whisper-quiet inverter AC + ceiling fan + blackout linen drapes",
      ],
      image: "/images/eden/primary-suite.jpg",
      alt: "Primary Courtyard Suite at Eden",
    },
    {
      id: "space-garden",
      name: "02 / GARDEN ARCH SUITE",
      subtitle: "Ground floor · Private palm patio",
      beds: "2 Single Beds (convertible to 1 King on request)",
      capacity: "2 Guests",
      highlights: [
        "Hand-carved limewash sleeping alcove with Swahili woven art",
        "Sliding teak doors onto a shaded private garden terrace",
        "En-suite walk-in rainfall shower & double travertine vanity",
      ],
      image: "/images/eden/guest-suite.jpg",
      alt: "Garden Arch Suite at Eden",
    },
    {
      id: "space-living",
      name: "03 / LIVING PAVILION & LOFT STUDIO",
      subtitle: "Indoor-outdoor flow · Dedicated workspace",
      beds: "1 Queen Daybed Suite (upstairs mezzanine)",
      capacity: "2 Guests",
      highlights: [
        "Folding floor-to-ceiling timber doors uniting lounge & garden",
        "Arched sunlit teak writing desk with 250 Mbps wired & Wi-Fi",
        "Sonos Era audio, curated African architecture library & chess set",
      ],
      image: "/images/eden/living-room.jpg",
      alt: "Living Pavilion at Eden",
    },
    {
      id: "space-kitchen",
      name: "04 / TRAVERTINE KITCHEN & ROOFTOP",
      subtitle: "Chef's pantry · Ocean pergola",
      beds: "6-seat solid teak dining table + 8-seat rooftop lounge",
      capacity: "Entertaining up to 8",
      highlights: [
        "Induction hob, espresso & pour-over bar with Kilimanjaro beans",
        "Triple-stage UV filtered drinking water tap + wine fridge",
        "Golden-hour rooftop terrace with woven lanterns & sea breeze",
      ],
      image: "/images/eden/kitchen-dining.jpg",
      alt: "Travertine Kitchen and Dining Pavilion at Eden",
    },
  ],
  amenities: [
    {
      title: "WORKSPACE & CONNECTIVITY",
      items: [
        "250 Mbps symmetrical fiber Wi-Fi (mesh coverage to pool & rooftop)",
        "Automatic Starlink satellite failover for uninterrupted calls",
        "Dedicated sunlit teak desk & ergonomic linen dining/work chair",
        "Universal power outlets & USB-C charging beside every bed",
      ],
    },
    {
      title: "OUTDOOR & WELLNESS",
      items: [
        "Private walled saltwater plunge pool (cleaned daily at dawn)",
        "Olive-wood sun loungers with thick raw-linen cushions & towels",
        "Golden-hour ocean-view rooftop pergola with woven pendant lanterns",
        "Skylit freestanding travertine soaking tub & outdoor rain shower",
      ],
    },
    {
      title: "KITCHEN & HOSPITALITY",
      items: [
        "Honed travertine island with 4-zone induction cooktop & oven",
        "Specialty Tanzanian coffee beans, Chemex pour-over & espresso maker",
        "Triple-stage UV filtered drinking water (zero single-use plastic)",
        "Optional private Swahili chef dinner arranged directly via Baraka",
      ],
    },
    {
      title: "COMFORT, POWER & SECURITY",
      items: [
        "Silent 10kVA solar + lithium inverter backup (zero blackout drops)",
        "Whisper-quiet inverter air conditioning in every bedroom & lounge",
        "24/7 staffed gatehouse, CCTV perimeter & private off-street parking",
        "Complimentary housekeeping every 3rd day & in-villa washer/dryer",
      ],
    },
  ],
  amenityShowcaseImages: [
    {
      url: "/images/eden/workspace-nook.jpg",
      alt: "Ocean-breeze teak writing desk and veranda",
      label: "Veranda Workspace",
      badge: "250 Mbps",
    },
    {
      url: "/images/eden/spa-bath.jpg",
      alt: "Sunken limewash courtyard lounge and pavilion",
      label: "Sunken Courtyard Lounge",
      badge: "Private Pool",
    },
  ],
  nearby: [
    {
      id: "n-1",
      name: "Kawa Specialty Coffee & Roastery",
      category: "Dining & Coffee",
      travelTime: "4 min",
      travelMode: "walk",
      lat: -6.7501,
      lng: 39.2772,
      hostTip: "Order the single-origin Mbeya cold brew and warm cardamom brioche before 9 AM.",
      position: 1,
    },
    {
      id: "n-2",
      name: "Coco Beach & Peninsula Promenade",
      category: "Beaches & Nature",
      travelTime: "6 min",
      travelMode: "walk",
      lat: -6.7568,
      lng: 39.2869,
      hostTip: "Best at sunrise for a calm coastal walk, or late afternoon for grilled cassava and ocean breeze.",
      position: 2,
    },
    {
      id: "n-3",
      name: "Bongoyo Island Marine Reserve Ferry",
      category: "Beaches & Nature",
      travelTime: "8 min",
      travelMode: "drive",
      lat: -6.7437,
      lng: 39.2665,
      hostTip: "Catch the 09:30 boat from Slipway jetty — pristine white sand and coral snorkelling 25 minutes offshore.",
      position: 3,
    },
    {
      id: "n-4",
      name: "Slipway Craft Market & Sunset Pier",
      category: "Culture & Markets",
      travelTime: "7 min",
      travelMode: "drive",
      lat: -6.7445,
      lng: 39.2673,
      hostTip: "Hand-carved Makonde ebony, kanga textiles, an independent bookshop, and dhow sunset views.",
      position: 4,
    },
    {
      id: "n-5",
      name: "Cape Town Fish Market & Coastal Grill",
      category: "Dining & Coffee",
      travelTime: "5 min",
      travelMode: "drive",
      lat: -6.7553,
      lng: 39.2825,
      hostTip: "Book a waterfront table at 18:15 for sunset over Msasani Bay and fresh line-caught red snapper.",
      position: 5,
    },
    {
      id: "n-6",
      name: "Nafasi Art Space (Contemporary Gallery)",
      category: "Culture & Markets",
      travelTime: "14 min",
      travelMode: "drive",
      lat: -6.7689,
      lng: 39.2542,
      hostTip: "Dar es Salaam's leading contemporary East African artist collective with open studios and weekend talks.",
      position: 6,
    },
    {
      id: "n-7",
      name: "Tulia Coastal Yoga & Breathwork Studio",
      category: "Wellness & Nightlife",
      travelTime: "5 min",
      travelMode: "walk",
      lat: -6.7488,
      lng: 39.2756,
      hostTip: "Open-air bamboo pavilion with 07:30 Vinyasa flow — mention you are staying at Eden for guest passes.",
      position: 7,
    },
    {
      id: "n-8",
      name: "Zanzibar Fast Ferry Terminal (Azam Marine)",
      category: "Beaches & Nature",
      travelTime: "22 min",
      travelMode: "drive",
      lat: -6.8214,
      lng: 39.2918,
      hostTip: "Easy 90-minute crossing to Stone Town — we can arrange a reliable morning driver directly to the VIP lounge.",
      position: 8,
    },
  ],
  seasonalRates: [
    {
      season: "Dry Coastal Season",
      months: "Jun – Oct",
      directNightlyUsd: 240,
      airbnbNightlyUsd: 274,
      minNights: 2,
    },
    {
      season: "Festive & High Summer",
      months: "Dec – Feb",
      directNightlyUsd: 285,
      airbnbNightlyUsd: 325,
      minNights: 3,
    },
    {
      season: "Green Quiet Season",
      months: "Mar – May · Nov",
      directNightlyUsd: 205,
      airbnbNightlyUsd: 234,
      minNights: 2,
    },
  ],
  houseRules: [
    {
      title: "Check-in & Check-out",
      detail:
        "Check-in from 15:00 (early luggage drop available from 10:00). Check-out by 11:00. Self check-in keypad code is sent 24 hours prior if you prefer contactless arrival.",
    },
    {
      title: "Quiet Hours & Gatherings",
      detail:
        "Eden is designed for rest and intimacy. Quiet courtyard hours are 22:00 – 07:30. No unapproved events or parties; registered guests only after 22:00.",
    },
    {
      title: "Smoking & Sustainability",
      detail:
        "All interior suites are strictly smoke-free. Outdoor smoking is permitted on the rooftop terrace only. Please switch off AC units when folding open the garden doors.",
    },
    {
      title: "Cancellation Policy (Direct Bookings)",
      detail:
        "Full 100% refund up to 7 days before check-in, and 50% refund up to 48 hours prior. Date changes are always complimentary subject to availability.",
    },
  ],
  faqs: [
    {
      q: "Why book directly on Eden instead of Airbnb?",
      a: "Booking directly with Baraka saves you the ~12–15% third-party guest service fee charged by booking platforms, includes priority early check-in when available, and adds a complimentary airport pick-up for stays of 5 nights or more. If you prefer Airbnb's platform protection, you can also book via our official Airbnb link anytime.",
    },
    {
      q: "How reliable are Wi-Fi and electricity for remote work?",
      a: "Very reliable. Eden runs on a dedicated 250 Mbps symmetrical fiber line backed up by automatic Starlink failover and a silent 10kVA solar-lithium inverter system — your video calls never drop even during municipal grid switches.",
    },
    {
      q: "How far is Julius Nyerere International Airport (DAR)?",
      a: "Approximately 35–45 minutes by private car depending on traffic. We can arrange a vetted private driver holding an Eden sign at arrivals for $30 USD (or complimentary on 5+ night direct stays).",
    },
    {
      q: "Can a private chef or grocery pre-stocking be arranged?",
      a: "Yes. Share your dietary preferences 48 hours before arrival and we can stock the travertine kitchen with fresh local fruit, cold drinks, and breakfast staples, or book our trusted coastal chef for a private Swahili dinner in the courtyard.",
    },
    {
      q: "Is the house suitable for families with children?",
      a: "Families are warmly welcome. We provide a wooden travel crib, high chair, and unbreakable poolside tableware on request. Note that the courtyard plunge pool is unfenced, so young children require adult supervision.",
    },
  ],
  reviews: [
    {
      id: "rev-1",
      guestName: "Zuri & Daniel K.",
      guestOrigin: "Nairobi, Kenya",
      stayMonth: "November 2026",
      rating: 5.0,
      quote:
        "Every photograph is completely honest — in fact the afternoon light across the limewash arches and travertine pool is even calmer in person. Baraka had cold hibiscus tea and fresh mango waiting after our flight.",
      isPublished: true,
    },
    {
      id: "rev-2",
      guestName: "Claire Beaumont",
      guestOrigin: "London, UK",
      stayMonth: "October 2026",
      rating: 5.0,
      quote:
        "We spent two weeks working remotely from Eden before heading to Zanzibar. Zero Wi-Fi hiccups, the arched desk nook is a dream, and walking five minutes to Kawa for morning coffee became our favorite ritual.",
      isPublished: true,
    },
    {
      id: "rev-3",
      guestName: "Tariq Al-Harthy",
      guestOrigin: "Muscat, Oman",
      stayMonth: "September 2026",
      rating: 4.9,
      quote:
        "Rare to find a personal host who cares this deeply about architecture and hospitality alike. The skylit stone soaking tub and sunset rooftop terrace alone are worth the stay.",
      isPublished: true,
    },
    {
      id: "rev-4",
      guestName: "Neema & Marcus O.",
      guestOrigin: "Cape Town, South Africa",
      stayMonth: "August 2026",
      rating: 5.0,
      quote:
        "Booked directly after finding Eden online and saved nearly $200 compared to platform fees. Baraka arranged our Bongoyo Island boat and a Swahili seafood dinner in the courtyard — unforgettable.",
      isPublished: true,
    },
  ],
  ratingBreakdown: [
    { label: "Cleanliness", score: 5.0 },
    { label: "Accuracy", score: 5.0 },
    { label: "Check-in", score: 4.9 },
    { label: "Communication", score: 5.0 },
    { label: "Location", score: 4.9 },
    { label: "Value", score: 4.9 },
  ],
  neighborhoodTitle: "MASAKI PENINSULA",
  neighborhoodDescription:
    "Dar es Salaam's leafy, ocean-breeze coastal peninsula — walkable, quiet after dark, and moments from Coco Beach, independent roasters, yoga studios, and the Bongoyo Island boat pier.",
  travelTimes: [
    { place: "Kawa Coffee & Dining Strip", time: "4 min walk" },
    { place: "Coco Beach Promenade", time: "6 min walk" },
    { place: "Slipway Pier (Bongoyo Ferry)", time: "7 min drive" },
    { place: "Zanzibar Fast Ferry (Azam)", time: "22 min drive" },
    { place: "Julius Nyerere Int'l Airport (DAR)", time: "38 min drive" },
  ],
  arrivalTitle: "ARRIVAL & PRIVATE TRANSFERS",
  arrivalNote:
    "Vetted private driver from DAR Airport ($30 USD, or complimentary on 5+ night direct stays). Exact gate pin & smart-lock code sent 24h before check-in.",
  footerNote: "2026 © EDEN · MASAKI PENINSULA, DAR ES SALAAM",
  icalImportUrl: null,
  isPublished: true,
  publishedSections: DEFAULT_PUBLISHED_SECTIONS,
  blockedDates: [],
  rateOverrides: [],
  promotions: [],
  supabaseConnected: false,
}

function asArray<T>(val: unknown, fallback: T[]): T[] {
  return Array.isArray(val) && val.length > 0 ? (val as T[]) : fallback
}

export const getEdenProperty = cache(async (): Promise<EdenProperty> => {
  const connected = isSupabaseConfigured()
  const supabase = getSupabasePublicClient()

  if (!connected || !supabase) {
    return { ...DEFAULT_EDEN_PROPERTY, supabaseConnected: false }
  }

  try {
    const { data: prop } = await supabase
      .from("properties")
      .select("*")
      .eq("is_published", true)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle()

    if (!prop) {
      return { ...DEFAULT_EDEN_PROPERTY, supabaseConnected: true }
    }

    const liveOnly = isLiveMode()

    let reviewsQuery = supabase
      .from("reviews")
      .select("*")
      .eq("property_id", prop.id)
      .eq("is_published", true)
      .order("created_at", { ascending: false })

    let blockedQuery = supabase
      .from("blocked_dates")
      .select("id, start_date, end_date, reason, label, booking_id")
      .eq("property_id", prop.id)
      .order("start_date", { ascending: true })

    let rateOverridesQuery = supabase
      .from("rate_overrides")
      .select("id, start_date, end_date, nightly_rate_usd, nightly_rate_tzs, label")
      .eq("property_id", prop.id)
      .order("start_date", { ascending: true })

    let promotionsQuery = supabase
      .from("promotions")
      .select("*")
      .eq("property_id", prop.id)
      .eq("is_active", true)
      .order("created_at", { ascending: false })

    if (liveOnly) {
      reviewsQuery = reviewsQuery.eq("is_demo", false)
      blockedQuery = blockedQuery.eq("is_demo", false)
      rateOverridesQuery = rateOverridesQuery.eq("is_demo", false)
      promotionsQuery = promotionsQuery.eq("is_demo", false)
    }

    const [
      { data: galleryRows },
      { data: nearbyRows },
      { data: reviewRows },
      { data: blockedRows },
      { data: rateOverrideRows },
      { data: promotionRows },
    ] = await Promise.all([
      supabase
        .from("gallery_images")
        .select("*")
        .eq("property_id", prop.id)
        .order("position", { ascending: true }),
      supabase
        .from("nearby_places")
        .select("*")
        .eq("property_id", prop.id)
        .order("position", { ascending: true }),
      reviewsQuery,
      blockedQuery,
      rateOverridesQuery,
      promotionsQuery,
    ])

    const usdToTzsRate = sanitizeExchangeRate(prop.usd_to_tzs_rate)
    const autoConvertCurrency =
      prop.auto_convert_currency != null ? Boolean(prop.auto_convert_currency) : true
    const priceDisplayMode: PriceDisplayMode =
      prop.price_display_mode === "tzs" ? "tzs" : "usd"
    const nightlyRateUsd = Number(prop.nightly_rate_usd)
    const cleaningFeeUsd = Number(prop.cleaning_fee_usd)
    const nightlyRateTzs = resolveTzsAmount(
      nightlyRateUsd,
      prop.nightly_rate_tzs,
      usdToTzsRate,
      autoConvertCurrency
    )
    const cleaningFeeTzs = resolveTzsAmount(
      cleaningFeeUsd,
      prop.cleaning_fee_tzs,
      usdToTzsRate,
      autoConvertCurrency
    )

    return {
      ...DEFAULT_EDEN_PROPERTY,
      id: String(prop.id),
      slug: String(prop.slug),
      name: String(prop.name),
      tagline: String(prop.tagline),
      homeEyebrow: prop.home_eyebrow || DEFAULT_EDEN_PROPERTY.homeEyebrow,
      homeIntro: prop.home_intro || DEFAULT_EDEN_PROPERTY.homeIntro,
      stampText: prop.stamp_text || DEFAULT_EDEN_PROPERTY.stampText,
      locationLabel: String(prop.location_label),
      city: String(prop.city),
      country: String(prop.country),
      lat: Number(prop.latitude),
      lng: Number(prop.longitude),
      nightlyRateUsd,
      nightlyRateTzs,
      cleaningFeeUsd,
      cleaningFeeTzs,
      priceDisplayMode,
      usdToTzsRate,
      autoConvertCurrency,
      directDiscountPct: Number(prop.direct_discount_pct),
      weeklyDiscountPct:
        prop.weekly_discount_pct != null
          ? Number(prop.weekly_discount_pct)
          : DEFAULT_EDEN_PROPERTY.weeklyDiscountPct,
      freeTransferMinNights:
        prop.free_transfer_min_nights != null
          ? Number(prop.free_transfer_min_nights)
          : DEFAULT_EDEN_PROPERTY.freeTransferMinNights,
      maxGuests: Number(prop.max_guests),
      bedrooms: Number(prop.bedrooms),
      beds: Number(prop.beds),
      bathrooms: Number(prop.bathrooms),
      wifiMbps: Number(prop.wifi_mbps),
      areaSqm: prop.area_sqm ? Number(prop.area_sqm) : DEFAULT_EDEN_PROPERTY.areaSqm,
      checkInTime: String(prop.check_in_time),
      checkOutTime: String(prop.check_out_time),
      minNights: Number(prop.min_nights),
      rating: prop.rating != null ? Number(prop.rating) : DEFAULT_EDEN_PROPERTY.rating,
      reviewCount:
        prop.review_count != null
          ? Number(prop.review_count)
          : DEFAULT_EDEN_PROPERTY.reviewCount,
      airbnbUrl: prop.airbnb_url || DEFAULT_EDEN_PROPERTY.airbnbUrl,
      whatsappNumber: String(
        prop.whatsapp_number || DEFAULT_EDEN_PROPERTY.whatsappNumber
      ).replace(/\D/g, ""),
      hostEmail: prop.host_email || DEFAULT_EDEN_PROPERTY.hostEmail,
      seoTitle: prop.seo_title || DEFAULT_EDEN_PROPERTY.seoTitle,
      seoDescription: prop.seo_description || DEFAULT_EDEN_PROPERTY.seoDescription,
      seoKeywords: asArray<string>(prop.seo_keywords, DEFAULT_EDEN_PROPERTY.seoKeywords),
      overviewHeading: prop.overview_heading || DEFAULT_EDEN_PROPERTY.overviewHeading,
      editorialIntro: prop.editorial_intro || DEFAULT_EDEN_PROPERTY.editorialIntro,
      editorialStory: asArray<string>(
        prop.editorial_story,
        DEFAULT_EDEN_PROPERTY.editorialStory
      ),
      highlights: asArray(prop.highlights, DEFAULT_EDEN_PROPERTY.highlights),
      heroBwImage: prop.hero_bw_image || DEFAULT_EDEN_PROPERTY.heroBwImage,
      heroMainImage: prop.hero_main_image || DEFAULT_EDEN_PROPERTY.heroMainImage,
      spaces: asArray<SpaceRoom>(prop.spaces, DEFAULT_EDEN_PROPERTY.spaces),
      amenities: asArray<AmenityGroup>(prop.amenities, DEFAULT_EDEN_PROPERTY.amenities),
      amenityShowcaseImages: asArray<AmenityShowcaseImage>(
        prop.amenity_showcase_images,
        DEFAULT_EDEN_PROPERTY.amenityShowcaseImages
      ),
      seasonalRates: asArray<SeasonalRate>(
        prop.seasonal_rates,
        DEFAULT_EDEN_PROPERTY.seasonalRates
      ),
      houseRules: asArray(prop.house_rules, DEFAULT_EDEN_PROPERTY.houseRules),
      faqs: asArray(prop.faqs, DEFAULT_EDEN_PROPERTY.faqs),
      ratingBreakdown: asArray(
        prop.rating_breakdown,
        DEFAULT_EDEN_PROPERTY.ratingBreakdown
      ),
      neighborhoodTitle:
        prop.neighborhood_title || DEFAULT_EDEN_PROPERTY.neighborhoodTitle,
      neighborhoodDescription:
        prop.neighborhood_description ||
        DEFAULT_EDEN_PROPERTY.neighborhoodDescription,
      travelTimes: asArray<TravelTimeItem>(
        prop.travel_times,
        DEFAULT_EDEN_PROPERTY.travelTimes
      ),
      arrivalTitle: prop.arrival_title || DEFAULT_EDEN_PROPERTY.arrivalTitle,
      arrivalNote: prop.arrival_note || DEFAULT_EDEN_PROPERTY.arrivalNote,
      footerNote: prop.footer_note || DEFAULT_EDEN_PROPERTY.footerNote,
      icalImportUrl: prop.ical_import_url || null,
      isPublished: Boolean(prop.is_published),
      publishedSections: {
        ...DEFAULT_PUBLISHED_SECTIONS,
        ...(prop.published_sections && typeof prop.published_sections === "object"
          ? (prop.published_sections as Partial<PublishedSections>)
          : {}),
      },
      host: {
        ...DEFAULT_EDEN_PROPERTY.host,
        name: prop.host_name || DEFAULT_EDEN_PROPERTY.host.name,
        role: prop.host_role || DEFAULT_EDEN_PROPERTY.host.role,
        superhostSince:
          prop.host_superhost_since || DEFAULT_EDEN_PROPERTY.host.superhostSince,
        bio: prop.host_bio || DEFAULT_EDEN_PROPERTY.host.bio,
        note: prop.host_note || DEFAULT_EDEN_PROPERTY.host.note,
        responseTime:
          prop.host_response_time || DEFAULT_EDEN_PROPERTY.host.responseTime,
        languages: asArray<string>(
          prop.host_languages,
          DEFAULT_EDEN_PROPERTY.host.languages
        ),
        avatarUrl: prop.host_avatar_url || DEFAULT_EDEN_PROPERTY.host.avatarUrl,
      },
      gallery:
        galleryRows && galleryRows.length > 0
          ? galleryRows.map((g: Record<string, unknown>) => ({
              id: String(g.id),
              url: String(g.url),
              alt: String(g.alt),
              caption: String(g.caption || g.alt),
              category: g.space_category as SpaceCategory,
              isHero: Boolean(g.is_hero),
              position: Number(g.position || 0),
            }))
          : DEFAULT_EDEN_PROPERTY.gallery,
      nearby:
        nearbyRows && nearbyRows.length > 0
          ? nearbyRows.map((n: Record<string, unknown>) => ({
              id: String(n.id),
              name: String(n.name),
              category: n.category as NearbyCategory,
              travelTime: String(n.travel_time),
              travelMode: (n.travel_mode || "walk") as "walk" | "drive" | "boat",
              lat: Number(n.latitude),
              lng: Number(n.longitude),
              hostTip: String(n.host_tip),
              position: Number(n.position || 0),
            }))
          : DEFAULT_EDEN_PROPERTY.nearby,
      reviews:
        reviewRows && reviewRows.length > 0
          ? reviewRows.map((r: Record<string, unknown>) => ({
              id: String(r.id),
              guestName: String(r.guest_name),
              guestOrigin: String(r.guest_origin),
              stayMonth: String(r.stay_month),
              rating: Number(r.rating),
              quote: String(r.quote),
              isPublished: Boolean(r.is_published),
            }))
          : liveOnly
            ? []
            : DEFAULT_EDEN_PROPERTY.reviews,
      blockedDates: (blockedRows || []).map((b: Record<string, unknown>) => ({
        id: String(b.id),
        startDate: String(b.start_date),
        endDate: String(b.end_date),
        reason: b.reason as BlockedDateRange["reason"],
        label: b.label ? String(b.label) : null,
        bookingId: b.booking_id ? String(b.booking_id) : null,
      })),
      rateOverrides: (rateOverrideRows || []).map((ro: Record<string, unknown>) => ({
        id: String(ro.id),
        startDate: String(ro.start_date),
        endDate: String(ro.end_date),
        nightlyRateUsd: Number(ro.nightly_rate_usd),
        nightlyRateTzs:
          ro.nightly_rate_tzs != null ? Number(ro.nightly_rate_tzs) : null,
        label: String(ro.label),
      })),
      promotions: (promotionRows || []).map((pm: Record<string, unknown>) => ({
        id: String(pm.id),
        kind: pm.kind === "promo_code" ? "promo_code" : "offer",
        title: String(pm.title),
        code: pm.code ? String(pm.code) : null,
        badgeText: pm.badge_text ? String(pm.badge_text) : null,
        discountType:
          pm.discount_type === "fixed_usd" || pm.discount_type === "fixed_tzs"
            ? pm.discount_type
            : "percentage",
        discountValue: Number(pm.discount_value),
        minNights: Number(pm.min_nights || 1),
        startDate: pm.start_date ? String(pm.start_date) : null,
        endDate: pm.end_date ? String(pm.end_date) : null,
        maxUses: pm.max_uses != null ? Number(pm.max_uses) : null,
        usesCount: Number(pm.uses_count || 0),
        isActive: Boolean(pm.is_active),
      })),
      supabaseConnected: true,
    }
  } catch (err) {
    console.error("[Eden] Falling back to default property data:", err)
    return { ...DEFAULT_EDEN_PROPERTY, supabaseConnected: true }
  }
})
