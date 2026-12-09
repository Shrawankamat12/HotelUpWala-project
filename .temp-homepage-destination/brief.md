# HotelUpWala destination carousel redesign

## Objective and audience
Replace the broken Popular Destinations card row in the existing React/Vite customer homepage. Travelers should be able to scan Indian destinations quickly, see real hotel counts, and open the matching city-filtered hotel results.

## Aesthetic direction
Premium, editorial hospitality photography with a calm navy, ivory, and warm-gold HotelUpWala identity. Use consistent image-led cards, restrained bottom gradients, generous spacing, and polished but subtle hover feedback. Preserve the existing homepage visual system and Admin-managed content.

## Content and behavior
- Keep the centered “Popular Destinations” heading and “Explore top cities for your next stay” subtitle.
- Keep each API destination and its existing city query parameter.
- Render every card at the same fixed basis and height using a horizontal, overflow-scrollable flex track; approximately 220–240px wide and 200–220px tall.
- Provide accessible, functional left/right controls; support native touch swipe and mouse drag without breaking card clicks.
- Keep the first card fully visible; controls must not cover names.
- Show destination name and actual API hotel count in a consistent bottom content area.
- Prefer Admin-managed image URLs. If missing or broken, use a relevant bundled local fallback photograph for Delhi, Goa, Mumbai, Jaipur, Manali, Shimla, Agra, and Bengaluru. Never replace a working Admin URL with a fallback. Avoid external image-host dependencies; record attribution and license for any bundled open-license photos.
- Handle unrecognized destinations without a broken image, location icon floating in the card center, or layout change.
- Maintain responsive card sizing: about six cards on wide desktops, three on tablet, and 1.5–2 on mobile.

## Typography and colors
Reuse existing Poppins/Poppins-like section heading styles, strong readable white destination labels, and navy/gold carousel controls. Keep the text contrast high without darkening the entire image.

## Image needs
Use landscape photographs of India Gate/Delhi, Goan beaches/resorts, Mumbai skyline, Jaipur/Hawa Mahal, Manali mountains/resorts, Shimla hill scenery, the Taj Mahal/Agra, and Bengaluru skyline. Admin data remains authoritative; bundled licensed assets are fallbacks only.

## Implementation constraints
Modify the existing homepage component and its customer styles. Inspect and neutralize conflicting grid rules from `storefront.css` and responsive `content.css`. Preserve `customerImageUrl`, the current public API, real published counts, and city navigation. Do not invent counts or listings or make unrelated backend changes. Add focused tests for any new fallback/interaction logic.

## Validation
Run focused frontend tests and the production build. If the running app is available, check card dimensions, image loads, arrows, dragging, and overflow at 1440, 1280, 768, 430, and 375px. Report any browser/runtime limitation rather than claiming unperformed visual checks.
