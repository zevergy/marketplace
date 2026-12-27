# Session Handoff -- Mercur.js (ZEVERGY fork)

## Current state

- **Repo**: `/Users/faizallm/development/zevergy/marketplace` (ZEVERGY fork of Mercur). Task tracking: `../ZEVERGY-Vault/Tasks/`.
- **Start**: `bun install && bun run build`, then `bun run dev`. `./scripts/dev.sh` only starts api 9000, admin 7001, vendor 7002 and does not rebuild packages.
- **Verify**: `bun run build`, `bun run lint`, and `DB_PORT=5433 bun run test:integration:http -- <pattern>` (run `bun install && bun run build` first).
- **Spec PR**: #4 (`test/t-091-bank-and-auth-specs`) is merged into `main` as `eda3942a`. The validation worktree is removed. The remote `chore/validation-infra` is another branch (Apple, 23 Dec); do not push there.
- **Debug logs**: committed in `6a1f93422`. Vendor panel logs print in dev builds, or in any build when `localStorage.mercur_debug` is set; the seller route logs at debug level (`LOG_LEVEL=debug`).
- Older session history (upstream Mercur work until 2026-11): `git log -p -- claude-progress.md`.

## Last Session: 2026-12-27 (evening) -- T-091 checks and tests

India bank details are merged to `main` as PR #2 (`7518dd82`). Local integration
tests now boot. Full flow: `docs/GOOGLE-SIGN-IN.md`.

### What works (verified locally)

- Google sign-in → `/auth/callback` → `/onboarding` (Google email prefilled) → seller created.
- Email/password: register → `GET /vendor/sellers` 200 → seller created → sign in again. New auth case passes (`http/auth` 5 of 5).
- Company step: PAN + GSTIN required (block on failure), CIN optional.
- Payment step, country India: account number (9–18 digits) + IFSC, validated in the form. Sent as `verification.bank` (recorded, never blocks) and stored as `payment_details.account_number` and `routing_number`.
- `http/seller/vendor/seller.spec.ts` 89 of 89 (two new India bank cases).
- Browser click-through of the India payment step: 6 of 6 cases. The upper-cased IFSC was seen in the request body, not verified in the database.
- Test values: PAN `ABCPE1234F`, GSTIN `27ABCPE1234F1ZB`, account `123456789012`, IFSC `HDFC0001234`.

### Not verified

- CI for the new spec cases: PR #4 merged while the four HTTP integration shards were still running; read their result on GitHub. `gh` is signed in as `claude-zevergy` (write on `zevergy/marketplace`, no access to `zevergy-vault`).
- Stored DB row and admin view for the bank details.

### Next steps

1. Read the HTTP integration shard results for PR #4 (merged before they finished) and the CI run on `main`.
2. Decisions needed (vault D-42): Q7 real PAN/GST provider and outage behaviour; where failed check attempts are stored; Q1–3 confirmed by the product owner. Open question: is INR available as a currency and region for Indian sellers (dev DB has only EUR and USD; the click-through used USD)?
3. Staging: Google redirect URI + `GOOGLE_*` env values.
4. Debug-mode errors: surface the real Google callback failure reason (today a bare 401; reason only in the API log as `info: fetch failed`).
5. Review by a supporting role; deliverable link from the owner's folder.

### Gotchas

- Local integration tests: `.env.test` says Postgres on 5432; local dev DB is 5433, so pass `DB_PORT=5433`. CI uses 5432; `.env.test` is unchanged.
- `bun install` rewrites `bun.lock` (`@mercurjs/*` `2.4.2-canary.9` to `canary.10`). Keep it out of commits, e.g. in the validation worktree.
- Old magento2 module error came from workspace `exports` pointing at unbuilt `.medusa/server` output. Build first.
- `./scripts/dev.sh` does not rebuild packages and Vite caches them: after `bun run build` in `packages/vendor` or `packages/core`, restart `dev.sh`.
- The dev stack runs from the sibling checkout `/Users/faizallm/development/zevergy/marketplace`; its vendor dist was stale and was rebuilt (gitignored only).
- Dev DB holds test sellers `TEST`, `T091 Bank Check` and `UI Click <timestamp>` (all pending approval).
- Vendor panel is on **7002** locally (some docs say 7001). The Google redirect URI must use 7002.
- Restarting servers does not sign you out: the token is in browser `localStorage` and stays valid.
