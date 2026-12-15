# EDEN — Personal Host Vacation Rental Site

Single-page architectural Airbnb advertising & direct-booking website for personal hosts, built with Next.js App Router, Tailwind CSS, Leaflet, Motion, and hosted Supabase (no local database required).

## Quick Start

```bash
npm install
npm run dev -- --port 3002
```

Open [http://localhost:3002](http://localhost:3002). Eden renders immediately with curated default data and switches automatically to live Supabase reads and inquiry persistence once you connect your hosted Supabase project.

## Connecting Hosted Supabase

1. Copy `.env.local.example` to `.env.local` and paste your hosted Supabase credentials:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-or-anon-key
   ```
2. Open the SQL Editor in your Supabase dashboard and run [`supabase/schema.sql`](supabase/schema.sql).
3. All tables (`properties`, `gallery_images`, `nearby_places`, `reviews`, `inquiries`) include Row-Level Security (RLS) policies — public read for published listings and write-only inquiry submissions for guests.
