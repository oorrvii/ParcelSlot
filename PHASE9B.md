# Midnight look, applied across the whole app

## Apply
1. Copy everything in this folder over your project (Replace when asked).
2. Delete these two files, which are no longer used:
   - `src/components/landing/palette-preview.tsx`
   - `src/components/landing/app-preview.tsx`
3. Restart `npm run dev`. No new packages, no database changes.

## What changed
- **Colours:** Midnight (deep navy + saffron) is now the app-wide palette. The preview bar and `?theme=` switch are gone.
- **App shell:** dark navy sidebar with a saffron marker on the current page and your avatar at the bottom; soft shadow under the top bar; saffron notification badge.
- **Page titles:** editorial serif headings, matching the landing page.
- **Metric tiles:** icons, larger numbers, soft depth. Tables and metric strips get a gentle shadow.
- **Resident overview:** the "Next delivery" panel is now a bold gradient card.
- **Sign-in page:** split layout with a brand panel.
- **Details:** clearer colours for the Assigned and Delivered badges; charts use saffron for parcels received.

## Check
Sign in as each demo role and click through the main screens, at desktop and phone width. Tell me what still feels basic.
