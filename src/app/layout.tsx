import type { Metadata } from "next"
import { Courier_Prime } from "next/font/google"
import "./globals.css"

const courierPrime = Courier_Prime({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-courier-prime",
  display: "swap",
})

const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3002"
).replace(/\/$/, "")

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "EDEN",
  title: {
    default: "EDEN | Private Architectural Coastal Villa — Masaki, Dar es Salaam",
    template: "%s | EDEN",
  },
  description:
    "Book Eden directly with your personal host. A 3-bedroom limewashed architectural sanctuary in Masaki Peninsula, Dar es Salaam with a private travertine plunge pool, rooftop ocean terrace, 250 Mbps fiber Wi-Fi, and curated local guide.",
  keywords: [
    "Dar es Salaam Airbnb",
    "Masaki Peninsula private villa",
    "luxury Airbnb Dar es Salaam",
    "boutique villa Tanzania",
    "book direct vacation rental Masaki",
    "Eden villa Dar es Salaam",
    "remote work villa East Africa",
    "private pool villa Masaki",
  ],
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    siteName: "EDEN",
    title: "EDEN | Private Architectural Coastal Villa in Masaki, Dar es Salaam",
    description:
      "Three sunlit suites, a private travertine plunge pool, golden-hour ocean rooftop terrace, and 250 Mbps fiber — hosted personally in Masaki.",
    images: [
      {
        url: "/images/eden/hero-pool.jpg",
        width: 1200,
        height: 1200,
        alt: "Eden private travertine plunge pool courtyard in Masaki, Dar es Salaam",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "EDEN | Private Architectural Villa — Masaki, Dar es Salaam",
    description:
      "Book directly with your host and save 12% vs. platform fees. Private pool, 3 suites, ocean rooftop terrace, 250 Mbps fiber.",
    images: ["/images/eden/hero-pool.jpg"],
  },
  robots: {
    index: true,
    follow: true,
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={courierPrime.variable}>
      <body className="bg-[#ECEDE7] text-[#171717] antialiased selection:bg-[#171717] selection:text-[#ECEDE7]">
        {children}
      </body>
    </html>
  )
}
