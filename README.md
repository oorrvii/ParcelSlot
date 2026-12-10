# ParcelSlot

Scheduled parcel deliveries for apartment societies. Parcels are received at an authorised society desk,
residents choose a delivery window, and a runner delivers within that window, confirmed by a one-time code.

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

## Local setup
```bash
npm install
cp .env.example .env          # Windows PowerShell: copy .env.example .env
# edit .env: set DATABASE_URL and AUTH_SECRET
npx prisma migrate dev        # applies all migrations
```
Prisma cannot express two partial unique indexes, so add them once as their own migration:
```bash
npx prisma migrate dev --create-only --name partial_indexes
# open the new prisma/migrations/<timestamp>_partial_indexes/migration.sql,
# paste in the contents of prisma/manual/partial_indexes.sql, save, then:
npx prisma migrate dev
```
Seed demo data and start the app:
```bash
npx prisma db seed            # synthetic demo society "Cedar Heights" (wipes existing data!)
npm run slots:ensure          # delivery windows for the next 14 days
npm run dev                   # http://localhost:3000
```

### Environment variables
| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string |
| `AUTH_SECRET` | yes | Signs session cookies and derives delivery codes (16+ characters) |
| `APP_URL` | no | Public address of the app |

The app refuses to start with a clear message if a required variable is missing or weak.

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

## Production
```bash
npm run build && npm start
```
1. Create a PostgreSQL database and set `DATABASE_URL` and `AUTH_SECRET` (use a new random secret; never reuse the demo one).
2. Apply migrations from your machine or CI: `npx prisma migrate deploy` (includes the partial-index migration).
3. **Do not run the demo seed in production** (the seed refuses to run when `NODE_ENV=production`).
4. Create the first society and admin: set `BOOTSTRAP_SOCIETY`, `BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_EMAIL`,
   `BOOTSTRAP_ADMIN_PASSWORD` and run `npm run bootstrap` (see the comment at the top of `scripts/bootstrap-society.ts`).
   Then sign in, change the password, and add residents, team and delivery windows from the admin screens.
5. Hosting example (Vercel + Neon): import the repository, add the environment variables, deploy. `postinstall` runs `prisma generate`.
   Use Neon's direct connection string for `DATABASE_URL` unless you know how your pooler handles transactions
   (the booking code relies on row locks inside transactions).
6. Health check: `GET /api/health` returns `{"status":"ok","database":"up"}`.

## Running many societies (platform owner)
Every society is a separate record: all of its data carries the society's id and every query is scoped to it, so societies never see each other's data.
A **platform owner** is a person who creates and manages societies. They are not tied to one society and see only counts and account details, never residents or parcels.

```bash
# make your own account a platform owner (PowerShell shown; use export on macOS/Linux)
$env:OWNER_EMAIL="you@example.com"
$env:OWNER_NAME="Your Name"            # only when the account does not exist yet
$env:OWNER_PASSWORD="a-long-password"  # only when the account does not exist yet
npm run make-owner
```
Sign in and you land on the platform area (`/platform`): create a society and its first admin (optionally with standard delivery windows),
see every society with its counts, reset a society admin's password, and deactivate or reactivate a society.

**Importing residents:** a society admin can add many residents at once: Residents and flats, then "Import from CSV". Download the template,
upload the file, check the preview, confirm. Buildings and flats are created when new, and each resident gets a random temporary password
(shown once, as a downloadable list). Up to 300 residents per file.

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
