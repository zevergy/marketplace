# Session Handoff -- Mercur.js (ZEVERGY fork)

## Current state

- **Repo**: `/Users/faizallm/development/zevergy/marketplace` (ZEVERGY fork of Mercur). Task tracking: `../ZEVERGY-Vault/Tasks/`.
- **Start**: `bun install && bun run dev` (builds packages first). `./scripts/dev.sh` only starts api 9000, admin 7001, vendor 7002 and does not rebuild packages.
- **Verify**: `bun run build`, `bun run lint` (oxlint), `bun run test:integration:http -- <pattern>`.
- **Blocker**: local integration tests do not start (`Cannot resolve module '@mercurjs/magento2-connector-plugin/providers/payment-external'`; `.env.test` also assumes Postgres on 5432 while the dev DB is on 5433). CI is the only place they run today.
- **Debug logs**: committed in `6a1f93422`. Vendor panel logs print in dev builds, or in any build when `localStorage.mercur_debug` is set; the seller route logs at debug level (`LOG_LEVEL=debug`).
- Older session history (upstream Mercur work until 2026-11): `git log -p -- claude-progress.md`.

## Last Session: 2026-12-27 — T-091 seller sign-in and registration

PR #1 (`feature/t-091-seller-registration`) is merged into `main`. Follow-up
branch `feat/t-091-india-bank-details`: Indian bank details on the onboarding
payment step. Full flow, charts and examples: `docs/GOOGLE-SIGN-IN.md`.

### What works (verified locally, live API)

- Google sign-in → `/auth/callback` → `/onboarding` (Google email prefilled) → seller created.
- Email/password: register → `GET /vendor/sellers` 200 before onboarding → seller created → sign in again, token carries the member and lists the store.
- Company step: PAN + GSTIN required (block on failure), CIN optional.
- Payment step, country India: account number (9–18 digits) + IFSC, both
  validated in the form; sent as `verification.bank` (recorded, never blocks;
  decision 27 Dec) and stored as `payment_details.account_number` and
  `routing_number` (IFSC is the Indian routing code; no migration).
- Test values: PAN `ABCPE1234F`, GSTIN `27ABCPE1234F1ZB`, account `123456789012`, IFSC `HDFC0001234`.
- Dev DB now holds test sellers `TEST` and `T091 Bank Check` (pending approval).

### Not verified

- CI result for the new `http/seller/vendor/seller.spec.ts` case (local
  integration suite cannot boot; see Current state). `gh` is not signed in on
  this machine, so check CI on GitHub.
- The India payment step was checked through the API, not clicked through in
  the browser.

### Next steps

1. Merge `feat/t-091-india-bank-details`.
2. Decisions needed (vault D-42): Q7 real PAN/GST provider and outage
   behaviour; where failed check attempts are stored; Q1–3 confirmed by the
   product owner.
3. Staging: Google redirect URI + `GOOGLE_*` env values.
4. Debug-mode errors: surface the real Google callback failure reason
   (today a bare 401; reason only in the API log as `info: fetch failed`).
5. Fix local integration-test boot (see `chore/validation-infra`).

### Gotchas

- `./scripts/dev.sh` does not rebuild packages and Vite caches them: after
  `bun run build` in `packages/vendor` or `packages/core`, restart `dev.sh`.
- Vendor panel is on **7002** locally (some docs say 7001). The Google
  redirect URI must use 7002.
- Restarting servers does not sign you out: the token is in browser
  `localStorage` and stays valid.
- Test identifiers passing the stub: PAN `ABCPE1234F`, GSTIN `27ABCPE1234F1ZB`.
