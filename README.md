# ParcelSlot

Scheduled parcel deliveries for apartment societies. Parcels are received at an authorised society desk,
residents choose a delivery window, and a runner delivers within that window, confirmed by a one-time code.
Live App Link: https://parcel-slot-5iov38sxn-oorrviis-projects.vercel.app/

**Roles:** resident, receiving staff, runner, society admin. **Multi-tenant:** every record belongs to a society.

## Stack
Next.js 15 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS 3 · PostgreSQL · Prisma 6 · Zod ·
Vitest (unit + integration) · Playwright (end-to-end).

## What is implemented
- **Landing page** and sign-in (signed cookie session, 8 hours, account lockout after 5 failed attempts for 15 minutes).
- **Resident:** overview, parcel list with search and filters, parcel detail with timeline, choose / change / cancel a delivery window, delivery code while a parcel is out for delivery, notifications, change password.
- **Receiving staff:** intake with resident search, parcel desk, parcel detail (edit shelf and note, hold / release), exceptions.
- **Runner:** route grouped by window, task page, start delivery, complete with one-time code, report an issue, completed list. No resident names or contact details are shown.
- **Society admin:** overview with live figures and charts, reports (7 / 14 / 30 days, CSV export), schedule board (batch runner assignment), parcels, residents and flats, team, settings (booking cutoff, default capacity), delivery windows, audit log, password reset for staff and residents.
- **Safety rules:** tenant scoping on every query, server-side role checks, atomic slot capacity (row locks), single active booking per parcel, hashed one-time codes that expire / allow limited attempts / work once, a timeline event and audit record for every state change.

## Requirements
- Node.js 20 or newer
- A PostgreSQL database (Neon free tier, a local install, or Docker)


## Demo accounts (synthetic data, local/demo use only)
Password for every account: `Demo@12345`

| Role | Email |
|---|---|
| Society admin | `admin@cedarheights.demo` |
| Receiving staff | `desk@cedarheights.demo` |
| Runners | `runner1@cedarheights.demo`, `runner2@cedarheights.demo` |
| Residents | `resident01@cedarheights.demo` ... `resident24@cedarheights.demo` (resident01 lives in flat A-101) |

Delivery codes: there is no SMS provider, so the resident sees their code on the parcel page while the parcel is out for delivery
(shown as "Demo mode"). Codes are derived from `AUTH_SECRET` and only a keyed hash is stored. With a real SMS provider you would send a
random code and store only its hash. After seeding an older database, `npm run otp:refresh` re-issues codes for deliveries already in progress.

## Tests
```bash
npm run typecheck
npm run lint
npm run test:unit          # fast, no database
npm run test:integration   # uses your seeded database; creates and removes its own temporary data
npm run e2e:install        # one time: downloads the Chromium browser for Playwright
npm run test:e2e           # starts the app if needed; needs seeded data and delivery windows
```
Integration tests cover: tenant isolation, role permissions, intake, hold / release, booking, rescheduling and cancelling,
simultaneous bookings never exceeding capacity, one-time code expiry / attempts / single use (including parallel guesses),
failed deliveries, admin settings and windows, people management, reports scoping, sign-in lockout and password changes.
End-to-end tests cover: the full intake-to-delivery flow, a failed attempt followed by a reschedule, admin creating a window,
access control, the landing page, and mobile layouts at 390px.

## Project structure
```
prisma/            schema, migrations, seed, manual SQL for partial indexes
scripts/           slots:ensure, otp:refresh, bootstrap-society
src/app/           routes: landing, login, (resident) (receiving) (runner) (admin), api
src/components/    ui, layout, parcels, scheduling, delivery, admin, charts, landing
src/features/      server actions per area (auth, parcels, scheduling, delivery, admin, account)
src/lib/           permissions, validation (Zod), errors, formatting, auth tokens, csv
src/server/        domain (pure rules), services (database logic), policies (tenant / role scoping)
tests/             unit, integration, e2e (Playwright)
```

## Security notes
- Every database query for society data is scoped by society; residents only ever see their own parcels, runners only their assigned ones
  (`src/server/policies/parcel-scope.ts`). Another user's parcel returns "not found", never "forbidden".
- Roles and society come from the database on every request, never from the cookie or the client.
- Passwords are bcrypt-hashed. Sign-in errors are identical for wrong password, unknown email, locked and deactivated accounts.
- Deactivating someone takes effect on their very next request.
- Secrets, delivery codes and passwords are never logged.

## Known limitations
- No photo upload for parcels (the database field exists; needs file storage).
- No email or SMS: notifications are in-app only, and delivery codes are shown in the app (demo mode).
- No self-service "forgot password": an admin resets passwords. Existing sessions stay valid until they expire (8 hours) after a password change.
- Lockout is per account; there is no IP-level rate limiting.
- One timezone (India, Asia/Kolkata) for "today" and for day grouping.
- A runner can start a delivery any time once assigned (no same-day rule).
- A user with several society memberships signs in to the first one (no society switcher).
- Charts are simple server-rendered SVG (no interactivity).
- The automated tests have been written to match the specification, but you must run them in your own environment to see results.
