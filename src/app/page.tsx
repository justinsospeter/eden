import type { Metadata } from "next"
import { getEdenProperty } from "@/lib/data/property"
import { formatActivePrice } from "@/lib/pricing/currency"
import { EdenExperience } from "@/components/eden/eden-experience"

export const revalidate = 60

export async function generateMetadata(): Promise<Metadata> {
  const property = await getEdenProperty()
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3002"
  ).replace(/\/$/, "")
  const ogImage = property.heroMainImage.startsWith("http")
    ? property.heroMainImage
    : `${siteUrl}${property.heroMainImage}`

  return {
    title: property.seoTitle,
    description: property.seoDescription,
    keywords: property.seoKeywords,
    openGraph: {
      type: "website",
      locale: "en_US",
      url: siteUrl,
      siteName: property.name,
      title: property.seoTitle,
      description: property.seoDescription,
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 1200,
          alt: `${property.name} — ${property.locationLabel}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: property.seoTitle,
      description: property.seoDescription,
      images: [ogImage],
    },
  }
}

export default async function EdenHomePage() {
  const property = await getEdenProperty()
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3002"
  ).replace(/\/$/, "")

  // Rich Structured Data for Google Vacation Rental / Hospitality SEO
  const lodgingJsonLd = {
    "@context": "https://schema.org",
    "@type": "VacationRental",
    name: property.name,
    description: property.seoDescription,
    url: siteUrl,
    image: property.gallery.map((g) =>
      g.url.startsWith("http") ? g.url : `${siteUrl}${g.url}`
    ),
    address: {
      "@type": "PostalAddress",
      addressLocality: property.city,
      addressRegion: property.neighborhoodTitle,
      addressCountry: property.country,
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: property.lat,
      longitude: property.lng,
    },
    numberOfRooms: property.bedrooms,
    occupancy: {
      "@type": "QuantitativeValue",
      maxValue: property.maxGuests,
    },
    checkinTime: property.checkInTime,
    checkoutTime: property.checkOutTime,
    priceRange: `${formatActivePrice(property.nightlyRateUsd, property.nightlyRateTzs, property.priceDisplayMode)}/night`,
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: property.rating,
      reviewCount: property.reviewCount,
      bestRating: 5,
    },
    amenityFeature: property.amenities.flatMap((group) =>
      group.items.map((name) => ({
        "@type": "LocationFeatureSpecification",
        name,
        value: true,
      }))
    ),
  }

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: property.faqs.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
      },
    })),
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(lodgingJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <EdenExperience property={property} />
    </>
  )
}
