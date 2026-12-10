# Phase 10: platform owner area and CSV resident import

## Apply (this phase changes the database)
1. Stop `npm run dev` (Ctrl+C). Copy everything in this folder over your project (Replace when asked).
   Files such as `src/lib/auth/token.ts`, `src/lib/auth/context.ts`, `src/server/services/auth.ts`, `src/middleware.ts`,
   `src/app/page.tsx` and `README.md` are updated.
2. Add the platform-owner flag to the database (nothing is deleted):
```
npx prisma migrate dev --name platform_owner
```
3. Make your own account a platform owner (PowerShell):
```
$env:OWNER_EMAIL="you@example.com"
$env:OWNER_NAME="Your Name"
$env:OWNER_PASSWORD="a-long-password"
npm run make-owner
```
4. Check and test:
```
npm run typecheck
npm run test:unit
npm run test:integration
npm run lint
npm run test:e2e
npm run dev
```

## Try it
1. Sign in with the owner account: you land on **/platform** (Societies).
2. **New society**: name, first admin (use Generate for a password), keep the delivery-windows box ticked, Create. You land on the society's page.
3. Open a private window and sign in as the new admin: an empty society, no demo data. Residents and flats, then **Import from CSV**:
   download the template, add a few rows, upload, check the preview, confirm, and download the temporary passwords.
4. Back as owner: the Societies list shows the counts. Try **Deactivate society**: that admin can no longer sign in. Reactivate it.
5. Sign in as `admin@cedarheights.demo` and open `/platform`: "You don't have access".

## Notes
- Platform owners see counts and account details only, never residents or parcels.
- Temporary passwords from an import are shown once; they are not stored anywhere readable.
- The demo accounts and Cedar Heights data are untouched.
