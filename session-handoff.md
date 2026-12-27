# Session Handoff -- Mercur.js (ZEVERGY fork)

## Current state

- **Repo**: `/Users/faizallm/development/zevergy/marketplace` (ZEVERGY fork of Mercur). Task tracking: `../ZEVERGY-Vault/Tasks/`.
- **Start**: `bun install && bun run dev` (builds packages first). `./scripts/dev.sh` only starts api 9000, admin 7001, vendor 7002 and does not rebuild packages.
- **Verify**: `bun run build`, `bun run lint` (oxlint), `bun run test:integration:http -- <pattern>`.
- **Blocker**: local integration tests do not start (`Cannot resolve module '@mercurjs/magento2-connector-plugin/providers/payment-external'`; `.env.test` also assumes Postgres on 5432 while the dev DB is on 5433). CI is the only place they run today.
- **Debug logs**: committed in `6a1f93422`. Vendor panel logs print in dev builds, or in any build when `localStorage.mercur_debug` is set; the seller route logs at debug level (`LOG_LEVEL=debug`).
- Older session history (upstream Mercur work until 2026-11): `git log -p -- claude-progress.md`.

## Last Session: 2026-12-27 — T-091 seller sign-in and registration

Branch `feature/t-091-seller-registration`, pushed; pull request to `main`.
Full flow, charts and examples: `docs/GOOGLE-SIGN-IN.md`.

### What works (verified locally)

- Google sign-in on the vendor login (`localhost:7002/login` → Google → `/auth/callback`).
- New Google user lands on `/onboarding` with the Google email; store email is prefilled.
- Company step asks PAN + GSTIN (required) and CIN (optional); Finish sends
  `verification`; `POST /vendor/sellers` → 201, seller `pending_approval`,
  `metadata.verification` PAN/GSTIN `pass` from the stub provider, Google
  identity linked to the new member.
- After Finish the wizard logs out and returns to `/login`; signing in again
  goes to `/store-select`.

### Commits this session

| Commit | Change |
| --- | --- |
| `34e1d1238` | Google button, `/auth/callback` page, email passed from the token to onboarding |
| `ad2c9cac1` | `GET /vendor/sellers` returns an empty list (not 401) for a token without a member, plus integration test |
| `c451e942a` | PAN/GSTIN/CIN on the onboarding company step (required step), `verification` on submit, store email prefill |

Docs: `docs/GOOGLE-SIGN-IN.md` (new),
`apps/docs/user-guide/vendor/onboarding.mdx`, `apps/docs/references/api/vendor/sellers/create-seller.mdx`,
`.../list-sellers.mdx`, `apps/docs/references/configuration.mdx`, `docs/PRODUCT.md`, `docs/ARCHITECTURE.md`,
`CLAUDE.md` (simplified state tracking), this file.

### Not verified

- The new `seller.spec.ts` case: the local integration suite cannot boot
  (unbuilt `@mercurjs/magento2-connector-plugin`; `.env.test` points at port
  5432 while the dev DB is on 5433). First run will be CI.
- Email/password sign-in was not re-tested after the changes.

### Working tree at handoff

Clean apart from `bun.lock`, `logs/` and `apps/storefront/AGENTS.md`, which predate this work and were left alone.

### Next steps

1. Get the pull request reviewed and merged.
2. Watch CI for `http/seller/vendor/seller.spec.ts`.
3. Payment step: replace IBAN/SWIFT with account number + IFSC for India and
   send `verification.bank`.
4. Debug-mode errors: surface the real Google callback failure reason
   (today a bare 401; reason only in the API log as `info: fetch failed`).
5. Staging: Google redirect URI + `GOOGLE_*` env values.
6. Vault: set T-091 to in_progress with progress; record the open decisions
   (who gets Google sign-in, buyer accounts, PAN/GST provider) in
   `PM/Decisions Log.md`.
7. Fix local integration-test boot (see `chore/validation-infra`).

### Gotchas

- `./scripts/dev.sh` does not rebuild packages and Vite caches them: after
  `bun run build` in `packages/vendor` or `packages/core`, restart `dev.sh`.
- Vendor panel is on **7002** locally (some docs say 7001). The Google
  redirect URI must use 7002.
- Restarting servers does not sign you out: the token is in browser
  `localStorage` and stays valid.
- Test identifiers passing the stub: PAN `ABCPE1234F`, GSTIN `27ABCPE1234F1ZB`.
