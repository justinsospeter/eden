export type AdminRole = "owner" | "manager" | "editor" | "viewer"

export const ADMIN_ROLES: {
  id: AdminRole
  label: string
  shortLabel: string
  description: string
  permissions: string[]
}[] = [
  {
    id: "owner",
    label: "Owner (Full Admin)",
    shortLabel: "OWNER",
    description: "Unrestricted access to operations, full-site CMS, visitor analytics, and team management.",
    permissions: [
      "Bookings, Inquiries & Calendar",
      "Full-Site CMS & Media Uploads",
      "Visitor Analytics & Reviews",
      "Invite Team Members & Assign Roles",
    ],
  },
  {
    id: "manager",
    label: "Property Manager",
    shortLabel: "MANAGER",
    description: "Day-to-day guest hospitality: bookings, inquiries, availability blocks, rate overrides, reviews, and visitor stats.",
    permissions: [
      "Bookings & Gate Codes",
      "Inquiries Inbox & Conversions",
      "Availability Calendar & Rate Overrides",
      "Reviews & Visitor Analytics",
    ],
  },
  {
    id: "editor",
    label: "Content Editor (CMS)",
    shortLabel: "EDITOR",
    description: "Edit website copy, SEO metadata, spaces, amenities, gallery photos, nearby pins, rates/FAQs, and reviews.",
    permissions: [
      "Full-Site CMS (All 8 Sections)",
      "Photo Uploads to Supabase Storage",
      "Reviews & Visitor Analytics",
      "No access to Guest Bookings / PII",
    ],
  },
  {
    id: "viewer",
    label: "Analyst (Read-Only)",
    shortLabel: "VIEWER",
    description: "Read-only access to property overview and website visitor traffic monitoring.",
    permissions: [
      "Dashboard Summary (Non-PII)",
      "Visitor Analytics (Day/Week/Month/Custom)",
      "No editing or guest data access",
    ],
  },
]

export function normalizeAdminRole(rawRole: unknown): AdminRole | null {
  if (rawRole === "admin" || rawRole === "owner") return "owner"
  if (rawRole === "manager") return "manager"
  if (rawRole === "editor") return "editor"
  if (rawRole === "viewer") return "viewer"
  return null
}

export function canManageOperations(role: AdminRole): boolean {
  return role === "owner" || role === "manager"
}

export function canManageCms(role: AdminRole): boolean {
  return role === "owner" || role === "editor"
}

export function canManageReviews(role: AdminRole): boolean {
  return role === "owner" || role === "manager" || role === "editor"
}

export function canManageUsers(role: AdminRole): boolean {
  return role === "owner"
}

export function canViewAnalytics(role: AdminRole): boolean {
  return role === "owner" || role === "manager" || role === "editor" || role === "viewer"
}

export type AdminSectionId =
  | "overview"
  | "analytics"
  | "bookings"
  | "inquiries"
  | "calendar"
  | "promotions"
  | "reviews"
  | "cms-identity"
  | "cms-story"
  | "cms-host"
  | "cms-spaces"
  | "cms-amenities"
  | "cms-gallery"
  | "cms-location"
  | "cms-rates"
  | "users"
  | "account"

export function canAccessSection(role: AdminRole, section: AdminSectionId): boolean {
  switch (section) {
    case "overview":
    case "analytics":
    case "account":
      return true
    case "bookings":
    case "inquiries":
    case "calendar":
    case "promotions":
      return canManageOperations(role)
    case "reviews":
      return canManageReviews(role)
    case "cms-identity":
    case "cms-story":
    case "cms-host":
    case "cms-spaces":
    case "cms-amenities":
    case "cms-gallery":
    case "cms-location":
    case "cms-rates":
      return canManageCms(role)
    case "users":
      return canManageUsers(role)
    default:
      return false
  }
}

export function getRoleMeta(role: AdminRole) {
  return ADMIN_ROLES.find((r) => r.id === role) || ADMIN_ROLES[3]
}
