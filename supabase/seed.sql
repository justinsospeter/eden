-- =============================================================================
-- EDEN — Idempotent Initial Seed for Hosted Supabase
-- =============================================================================

do $$
declare
  v_prop_id uuid;
begin
  select id into v_prop_id from public.properties where slug = 'eden-masaki' limit 1;

  if v_prop_id is null then
    insert into public.properties (
      slug, name, tagline, home_eyebrow, home_intro, stamp_text,
      location_label, city, country, latitude, longitude,
      nightly_rate_usd, cleaning_fee_usd, direct_discount_pct, weekly_discount_pct, free_transfer_min_nights,
      max_guests, bedrooms, beds, bathrooms, wifi_mbps, area_sqm,
      check_in_time, check_out_time, min_nights, rating, review_count,
      airbnb_url, whatsapp_number, host_email,
      host_name, host_role, host_superhost_since, host_bio, host_note,
      host_response_time, host_languages, host_avatar_url,
      hero_bw_image, hero_main_image,
      seo_title, seo_description, overview_heading, editorial_intro, editorial_story,
      highlights, spaces, amenities, seasonal_rates, house_rules, faqs, rating_breakdown,
      is_published
    ) values (
      'eden-masaki',
      'EDEN',
      'A QUIET SANCTUARY BY THE INDIAN OCEAN',
      'Personal Host Villa · 6 Guests · 3 Suites · 250 Mbps',
      'Limewashed arches, honed travertine stone, a private saltwater plunge pool, and a sunset ocean terrace — hosted personally in Masaki.',
      'Hosted with care · Book direct · ',
      'Masaki Peninsula · Dar es Salaam, Tanzania',
      'Dar es Salaam',
      'Tanzania',
      -6.7518,
      39.2794,
      240,
      45,
      12,
      8,
      5,
      6,
      3,
      4,
      3.5,
      250,
      310,
      '15:00',
      '11:00',
      2,
      4.96,
      84,
      'https://www.airbnb.com/',
      '255754000000',
      'hello@edenmasaki.com',
      'Baraka Mushi',
      'Personal Host & Architectural Designer',
      '2021',
      'I restored Eden over eighteen months with local coastal masons, teak joiners, and textile weavers from Bagamoyo and Zanzibar. Hosting personally means no lockbox guesswork or generic agencies — just thoughtful preparation, fresh Tanzanian peaberry coffee waiting on the island, and honest local advice whenever you want it.',
      'Whether you are arriving after a Serengeti safari, working remotely for a month, or gathering family by the coast, Eden is prepared specifically for your rhythm.',
      'Under 45 mins',
      array['English', 'Swahili'],
      '/images/eden/host-portrait.jpg',
      '/images/eden/hero-bw.jpg',
      '/images/eden/hero-pool.jpg',
      'EDEN | Private Architectural Villa in Masaki, Dar es Salaam',
      'Stay at Eden, a sunlit 3-bedroom limewashed architectural villa in Masaki Peninsula, Dar es Salaam featuring a private travertine plunge pool, golden-hour rooftop lounge, skylit soaking bath, and 250 Mbps fiber Wi-Fi. Book direct with your personal host and save 12% over Airbnb fees.',
      'DESIGNED FOR UNHURRIED COASTAL LIVING',
      'Hand-trowelled limewash walls, honed travertine stone, and tall teak doors that fold completely open to salt-scented tropical palms. Eden is a private three-suite architectural residence crafted for unhurried mornings, effortless remote work, and warm coastal evenings.',
      array[
        'Tucked down a quiet, tree-lined cul-de-sac on the Masaki Peninsula — five minutes on foot from Coco Beach and Dar es Salaam''s finest cafés — Eden was conceived as an antidote to anonymous glass hotels. Every surface is tactile and grounded: hand-carved East African teak, raw Belgian and coastal linen, unlacquered brass, and shaded travertine that stays naturally cool beneath bare feet.',
        'At the heart of the house sits a walled plunge-pool courtyard framed by mature olive and palm trees, giving complete privacy from morning espresso to late-night swims. Upstairs, an open timber-pergola rooftop lounge catches the evening Indian Ocean breeze at golden hour.',
        'Engineered for modern travellers and extended stays, Eden pairs slow living with serious infrastructure: symmetrical 250 Mbps fiber internet with automatic Starlink failover, full silent solar-inverter backup power, triple-stage UV drinking water filtration, and discreet 24/7 perimeter security.'
      ],
      '[
        {"label":"Private Plunge Pool","value":"Saltwater & Shaded","detail":"Walled travertine courtyard with teak loungers and outdoor rain shower."},
        {"label":"Remote-Work Ready","value":"250 Mbps Fiber","detail":"Dedicated sunlit teak writing desk, Starlink backup, and full solar UPS."},
        {"label":"Book Direct Savings","value":"Save 12% vs. Airbnb","detail":"Zero third-party service fees plus complimentary airport transfer on 5+ nights."},
        {"label":"Self or Hosted Check-In","value":"Flexible Arrival","detail":"Personal welcome by Baraka or seamless smart-keypad entry for late flights."}
      ]'::jsonb,
      '[
        {"id":"space-primary","name":"01 / PRIMARY COURTYARD SUITE","subtitle":"Ground floor · Pool & garden access","beds":"1 California King Bed (organic cotton-linen)","capacity":"2 Guests","highlights":["Direct French doors to the plunge pool courtyard","Skylit travertine en-suite with soaking tub & rainfall shower","Whisper-quiet inverter AC + ceiling fan + blackout linen drapes"],"image":"/images/eden/primary-suite.jpg","alt":"Primary Courtyard Suite at Eden"},
        {"id":"space-garden","name":"02 / GARDEN ARCH SUITE","subtitle":"Ground floor · Private palm patio","beds":"2 Single Beds (convertible to 1 King on request)","capacity":"2 Guests","highlights":["Hand-carved limewash sleeping alcove with Swahili woven art","Sliding teak doors onto a shaded private garden terrace","En-suite walk-in rainfall shower & double travertine vanity"],"image":"/images/eden/guest-suite.jpg","alt":"Garden Arch Suite at Eden"},
        {"id":"space-living","name":"03 / LIVING PAVILION & LOFT STUDIO","subtitle":"Indoor-outdoor flow · Dedicated workspace","beds":"1 Queen Daybed Suite (upstairs mezzanine)","capacity":"2 Guests","highlights":["Folding floor-to-ceiling timber doors uniting lounge & garden","Arched sunlit teak writing desk with 250 Mbps wired & Wi-Fi","Sonos Era audio, curated African architecture library & chess set"],"image":"/images/eden/living-room.jpg","alt":"Living Pavilion at Eden"},
        {"id":"space-kitchen","name":"04 / TRAVERTINE KITCHEN & ROOFTOP","subtitle":"Chef''s pantry · Ocean pergola","beds":"6-seat solid teak dining table + 8-seat rooftop lounge","capacity":"Entertaining up to 8","highlights":["Induction hob, espresso & pour-over bar with Kilimanjaro beans","Triple-stage UV filtered drinking water tap + wine fridge","Golden-hour rooftop terrace with woven lanterns & sea breeze"],"image":"/images/eden/kitchen-dining.jpg","alt":"Travertine Kitchen and Dining Pavilion at Eden"}
      ]'::jsonb,
      '[
        {"title":"WORKSPACE & CONNECTIVITY","items":["250 Mbps symmetrical fiber Wi-Fi (mesh coverage to pool & rooftop)","Automatic Starlink satellite failover for uninterrupted calls","Dedicated sunlit teak desk & ergonomic linen dining/work chair","Universal power outlets & USB-C charging beside every bed"]},
        {"title":"OUTDOOR & WELLNESS","items":["Private walled saltwater plunge pool (cleaned daily at dawn)","Olive-wood sun loungers with thick raw-linen cushions & towels","Golden-hour ocean-view rooftop pergola with woven pendant lanterns","Skylit freestanding travertine soaking tub & outdoor rain shower"]},
        {"title":"KITCHEN & HOSPITALITY","items":["Honed travertine island with 4-zone induction cooktop & oven","Specialty Tanzanian coffee beans, Chemex pour-over & espresso maker","Triple-stage UV filtered drinking water (zero single-use plastic)","Optional private Swahili chef dinner arranged directly via Baraka"]},
        {"title":"COMFORT, POWER & SECURITY","items":["Silent 10kVA solar + lithium inverter backup (zero blackout drops)","Whisper-quiet inverter air conditioning in every bedroom & lounge","24/7 staffed gatehouse, CCTV perimeter & private off-street parking","Complimentary housekeeping every 3rd day & in-villa washer/dryer"]}
      ]'::jsonb,
      '[
        {"season":"Dry Coastal Season","months":"Jun – Oct","directNightlyUsd":240,"airbnbNightlyUsd":274,"minNights":2},
        {"season":"Festive & High Summer","months":"Dec – Feb","directNightlyUsd":285,"airbnbNightlyUsd":325,"minNights":3},
        {"season":"Green Quiet Season","months":"Mar – May · Nov","directNightlyUsd":205,"airbnbNightlyUsd":234,"minNights":2}
      ]'::jsonb,
      '[
        {"title":"Check-in & Check-out","detail":"Check-in from 15:00 (early luggage drop available from 10:00). Check-out by 11:00. Self check-in keypad code is sent 24 hours prior if you prefer contactless arrival."},
        {"title":"Quiet Hours & Gatherings","detail":"Eden is designed for rest and intimacy. Quiet courtyard hours are 22:00 – 07:30. No unapproved events or parties; registered guests only after 22:00."},
        {"title":"Smoking & Sustainability","detail":"All interior suites are strictly smoke-free. Outdoor smoking is permitted on the rooftop terrace only. Please switch off AC units when folding open the garden doors."},
        {"title":"Cancellation Policy (Direct Bookings)","detail":"Full 100% refund up to 7 days before check-in, and 50% refund up to 48 hours prior. Date changes are always complimentary subject to availability."}
      ]'::jsonb,
      '[
        {"q":"Why book directly on Eden instead of Airbnb?","a":"Booking directly with Baraka saves you the ~12–15% third-party guest service fee charged by booking platforms, includes priority early check-in when available, and adds a complimentary airport pick-up for stays of 5 nights or more. If you prefer Airbnb''s platform protection, you can also book via our official Airbnb link anytime."},
        {"q":"How reliable are Wi-Fi and electricity for remote work?","a":"Very reliable. Eden runs on a dedicated 250 Mbps symmetrical fiber line backed up by automatic Starlink failover and a silent 10kVA solar-lithium inverter system — your video calls never drop even during municipal grid switches."},
        {"q":"How far is Julius Nyerere International Airport (DAR)?","a":"Approximately 35–45 minutes by private car depending on traffic. We can arrange a vetted private driver holding an Eden sign at arrivals for $30 USD (or complimentary on 5+ night direct stays)."},
        {"q":"Can a private chef or grocery pre-stocking be arranged?","a":"Yes. Share your dietary preferences 48 hours before arrival and we can stock the travertine kitchen with fresh local fruit, cold drinks, and breakfast staples, or book our trusted coastal chef for a private Swahili dinner in the courtyard."},
        {"q":"Is the house suitable for families with children?","a":"Families are warmly welcome. We provide a wooden travel crib, high chair, and unbreakable poolside tableware on request. Note that the courtyard plunge pool is unfenced, so young children require adult supervision."}
      ]'::jsonb,
      '[
        {"label":"Cleanliness","score":5.0},
        {"label":"Accuracy","score":5.0},
        {"label":"Check-in","score":4.9},
        {"label":"Communication","score":5.0},
        {"label":"Location","score":4.9},
        {"label":"Value","score":4.9}
      ]'::jsonb,
      true
    ) returning id into v_prop_id;

    -- Gallery Images (10)
    insert into public.gallery_images (property_id, url, alt, caption, space_category, is_hero, position) values
      (v_prop_id, '/images/eden/hero-pool.jpg', 'Eden walled travertine courtyard with turquoise plunge pool and teak sun loungers', 'Private saltwater plunge pool & travertine courtyard framed by palms', 'Exterior & Pool', true, 1),
      (v_prop_id, '/images/eden/living-room.jpg', 'Sunlit minimalist living room with limewashed plaster walls and folding teak glass doors', 'Open-plan living pavilion with folding timber doors to the garden', 'Living & Dining', true, 2),
      (v_prop_id, '/images/eden/primary-suite.jpg', 'Primary bedroom suite with low teak king bed, ivory linen, and sheer drifting curtains', 'Suite 01 — Primary King Suite with private courtyard french doors', 'Bedrooms', true, 3),
      (v_prop_id, '/images/eden/kitchen-dining.jpg', 'Honed travertine kitchen island, fluted oak cabinetry, and solid teak 6-seat dining table', 'Chef''s travertine kitchen & 6-seat timber dining pavilion', 'Living & Dining', true, 4),
      (v_prop_id, '/images/eden/rooftop-sunset.jpg', 'Golden hour rooftop lounge terrace with limewashed banquettes, woven lanterns, and ocean view', 'Sunset rooftop lounge overlooking the palms and Indian Ocean', 'Exterior & Pool', true, 5),
      (v_prop_id, '/images/eden/spa-bath.jpg', 'Skylit travertine spa bathroom with freestanding stone soaking tub and brass rainfall shower', 'Skylit travertine soaking bath & open-air tropical rainfall shower', 'Bath & Wellness', false, 6),
      (v_prop_id, '/images/eden/guest-suite.jpg', 'Garden guest suite with two woven rattan twin beds under a limewashed arch alcove', 'Suite 02 — Garden Twin / Convertible King Suite opening to patio', 'Bedrooms', false, 7),
      (v_prop_id, '/images/eden/workspace-nook.jpg', 'Sunlit arched window writing nook with solid teak desk and ceramic pour-over coffee set', 'Dedicated sunlit workspace nook with arched palm window', 'Workspace & Details', false, 8),
      (v_prop_id, '/images/eden/hero-bw.jpg', 'Monochrome architectural study of Eden''s hand-trowelled limewash plaster arches', 'Hand-trowelled limewash courtyard colonnade in midday light', 'Exterior & Pool', false, 9),
      (v_prop_id, '/images/eden/host-portrait.jpg', 'Personal host Baraka Mushi standing in Eden''s sunlit courtyard', 'Hosted personally by Baraka — tailored welcomes & local guidance', 'Workspace & Details', false, 10);

    -- Nearby Places (8)
    insert into public.nearby_places (property_id, name, category, travel_time, travel_mode, latitude, longitude, host_tip, position) values
      (v_prop_id, 'Kawa Specialty Coffee & Roastery', 'Dining & Coffee', '4 min', 'walk', -6.7501, 39.2772, 'Order the single-origin Mbeya cold brew and warm cardamom brioche before 9 AM.', 1),
      (v_prop_id, 'Coco Beach & Peninsula Promenade', 'Beaches & Nature', '6 min', 'walk', -6.7568, 39.2869, 'Best at sunrise for a calm coastal walk, or late afternoon for grilled cassava and ocean breeze.', 2),
      (v_prop_id, 'Bongoyo Island Marine Reserve Ferry', 'Beaches & Nature', '8 min', 'drive', -6.7437, 39.2665, 'Catch the 09:30 boat from Slipway jetty — pristine white sand and coral snorkelling 25 minutes offshore.', 3),
      (v_prop_id, 'Slipway Craft Market & Sunset Pier', 'Culture & Markets', '7 min', 'drive', -6.7445, 39.2673, 'Hand-carved Makonde ebony, kanga textiles, an independent bookshop, and dhow sunset views.', 4),
      (v_prop_id, 'Cape Town Fish Market & Coastal Grill', 'Dining & Coffee', '5 min', 'drive', -6.7553, 39.2825, 'Book a waterfront table at 18:15 for sunset over Msasani Bay and fresh line-caught red snapper.', 5),
      (v_prop_id, 'Nafasi Art Space (Contemporary Gallery)', 'Culture & Markets', '14 min', 'drive', -6.7689, 39.2542, 'Dar es Salaam''s leading contemporary East African artist collective with open studios and weekend talks.', 6),
      (v_prop_id, 'Tulia Coastal Yoga & Breathwork Studio', 'Wellness & Nightlife', '5 min', 'walk', -6.7488, 39.2756, 'Open-air bamboo pavilion with 07:30 Vinyasa flow — mention you are staying at Eden for guest passes.', 7),
      (v_prop_id, 'Zanzibar Fast Ferry Terminal (Azam Marine)', 'Beaches & Nature', '22 min', 'drive', -6.8214, 39.2918, 'Easy 90-minute crossing to Stone Town — we can arrange a reliable morning driver directly to the VIP lounge.', 8);

    -- Verified Guest Reviews (4)
    insert into public.reviews (property_id, guest_name, guest_origin, stay_month, rating, quote, is_published) values
      (v_prop_id, 'Zuri & Daniel K.', 'Nairobi, Kenya', 'November 2026', 5.0, 'Every photograph is completely honest — in fact the afternoon light across the limewash arches and travertine pool is even calmer in person. Baraka had cold hibiscus tea and fresh mango waiting after our flight.', true),
      (v_prop_id, 'Claire Beaumont', 'London, UK', 'October 2026', 5.0, 'We spent two weeks working remotely from Eden before heading to Zanzibar. Zero Wi-Fi hiccups, the arched desk nook is a dream, and walking five minutes to Kawa for morning coffee became our favorite ritual.', true),
      (v_prop_id, 'Tariq Al-Harthy', 'Muscat, Oman', 'September 2026', 4.9, 'Rare to find a personal host who cares this deeply about architecture and hospitality alike. The skylit stone soaking tub and sunset rooftop terrace alone are worth the stay.', true),
      (v_prop_id, 'Neema & Marcus O.', 'Cape Town, South Africa', 'August 2026', 5.0, 'Booked directly after finding Eden online and saved nearly $200 compared to platform fees. Baraka arranged our Bongoyo Island boat and a Swahili seafood dinner in the courtyard — unforgettable.', true);

    -- Sample Reservations (trigger automatically syncs confirmed stays to blocked_dates)
    insert into public.bookings (
      property_id, confirmation_code, source, status, payment_status,
      guest_name, guest_email, guest_phone, check_in, check_out, guests,
      nightly_rate_usd, cleaning_fee_usd, total_usd, gate_code, host_notes
    ) values
      (v_prop_id, 'EDN-2612A', 'direct', 'confirmed', 'paid', 'Amina & David Nyerere', 'amina.n@example.com', '+254 712 440 890', current_date + 4, current_date + 9, 4, 240, 45, 1245, '4829#', 'Complimentary DAR airport pickup confirmed (5 nights). Cold hibiscus & mango ready.'),
      (v_prop_id, 'EDN-2612B', 'airbnb', 'confirmed', 'paid', 'Sofia Lindqvist', 'sofia.l@example.com', '+46 70 555 2190', current_date + 14, current_date + 18, 2, 274, 45, 1141, '7391#', 'Remote work stay — prefers early luggage drop at 11:00.'),
      (v_prop_id, 'EDN-2701C', 'whatsapp', 'pending', 'deposit_paid', 'Kofi Mensah & Family', 'kofi.m@example.com', '+233 24 881 2001', current_date + 24, current_date + 31, 6, 221, 45, 1592, '9104#', 'Weekly 8% direct discount applied. Requested wooden travel crib & Swahili chef dinner.');

    -- Sample Manual Owner Block & Festive Rate Override
    insert into public.blocked_dates (property_id, start_date, end_date, reason, label) values
      (v_prop_id, current_date + 10, current_date + 12, 'maintenance', 'Limewash Courtyard Touch-up & Pool Filter Service');

    insert into public.rate_overrides (property_id, start_date, end_date, nightly_rate_usd, label) values
      (v_prop_id, current_date + 20, current_date + 35, 285, 'Festive High Summer Rate');

    -- Sample Incoming Inquiries
    insert into public.inquiries (
      property_id, property_slug, guest_name, guest_email, guest_phone,
      check_in, check_out, guests, estimated_total_usd, message, status
    ) values
      (v_prop_id, 'eden-masaki', 'Elena Rostova', 'elena.rostova@example.com', '+44 7700 900321', current_date + 36, current_date + 41, 3, 1245, 'Hi Baraka! Coming to Dar after a week in Serengeti. Would love to book direct and arrange a Swahili seafood dinner on our second night.', 'new'),
      (v_prop_id, 'eden-masaki', 'Juma & Sarah K.', 'juma.k@example.com', '+255 754 312 889', current_date + 44, current_date + 47, 4, 765, 'Celebrating our anniversary — is late check-out at 13:00 possible on Sunday?', 'replied');
  end if;
end $$;
