# Session Handoff -- Mercur.js (ZEVERGY fork)

## Current state

- **Repo**: `/Users/faizallm/development/zevergy/marketplace` (ZEVERGY fork of Mercur). Task tracking: `../ZEVERGY-Vault/Tasks/`.
- **Running main locally**: the sibling checkout is at `0d1017ef` (PR #7); `main` is now `e822ec55` (docs only since then). Start with `bun install && bun run build`, then `./scripts/dev.sh`. The script starts API 9000, admin 7001, vendor 7002, and kills whatever is on those ports. It does not rebuild packages.
- **Verify**: `bun run build`, `bun run lint`, and `DB_PORT=5433 bun run test:integration:http -- <pattern>`. Never run the whole `test:integration:http` locally.
- **Merged to `main`**: PR #8 Google sign-in staging guide (`48ebd5a0`), PR #9 handoff (`e822ec55`), PR #2 India bank details (`7518dd82`), PR #4 spec cases (`eda3942a`), PR #5 handoff (`f0bd1167`), PR #6 `fix(core)` admin module and audit-log route permissions (`bcc768be`, cherry-picked from `chore/validation-infra`, original author kept), PR #7 `fix(core)` generic auth-callback message outside development (`0d1017ef`).
- **Google sign-in, returning seller (local, main)**: confirmed by the product owner from screenshots: sign in, then `/store-select` (store TEST, Pending), then dashboard `/orders`.
- **Remote `origin/chore/validation-infra`** (Apple, 3 commits) is not merged. Its `f45a4938` adds `bun run validate`, a CI step, vitest, `.claude` hooks and a jest config fix. Conflicts with `main` in `.gitignore` and `claude-progress.md`. Do not push to it.

## What changed in the last session (2026-12-29)

- PRs #6 and #7 merged on 2026-12-28 UTC with no lint or integration CI run on those commits (only CodeQL was queued). Checked read-only with `gh` on 2026-12-29.
- PR #7 behaviour: on `/auth/:actor_type/:auth_provider/callback`, the 401 body is `{"type":"unauthorized","message":"Authentication failed"}` unless `NODE_ENV` starts with `dev` (unset counts as development). The full reason is still in the server log. The panel no longer shows `?error=` from the URL.
- Checks run on `main` `0d1017ef` on 2026-12-29 (local, never the full integration suite): `bun run lint` exit 0; `http/auth` 2 suites, 12 of 12; `http/permissions` 2 suites, 17 of 17. The checkout had uncommitted local changes to `CLAUDE.md` and `bun.lock` that do not affect these tests. This is a local run, not CI.
- Bugs T-095 to T-100 are filed and merged in the vault (PR #11); the T-091 close-out and D-49 are merged too (PR #10). `gh` cannot see the vault repo, so vault PRs are opened by the owner from compare URLs.
- **GitHub Actions is disabled for `zevergy/marketplace`** (banner: contact GitHub Support). Lint and Build & Integration Test have not run on PRs #6 to #9 or on `main` since 2026-12-27; CodeQL runs sit queued and cannot be cancelled. Repo Actions settings look normal, so the cause is above the repo (billing or a GitHub-side disable). Tracked as a separate task; self-hosted runner setup is also parked there (it needs Actions enabled, and the workflows target `ubuntu-latest` with Linux service containers).

## Not verified

- CI on the PR #6 and PR #7 commits (no lint or integration run seen on `main` for them).
- CI for PR #4: the four HTTP integration shards and "Integration tests passed" were reported green.
- The new-seller path: `/onboarding` with a never-registered Google account.
- The generic auth-callback message on a live run with `NODE_ENV=staging` (unset counts as development and shows the reason).
- The text of one console error and one warning seen in DevTools.
- Stored DB row and admin view for the bank details.

## Blockers

- **Staging Google sign-in** needs `NODE_ENV=staging`, not `production`. The stub PAN/GST provider throws in production (`packages/core/src/utils/verification/factory.ts:12`), and `medusa start` defaults `NODE_ENV` to production. Staging's current value is unknown.
- **Staging Google settings** are not set: the redirect URI is `https://<staging-vendor-host>/auth/callback` (the staging host, not port 7002) and must equal `GOOGLE_CALLBACK_URL`; the three `GOOGLE_*` values are also not set. The checklist is in `docs/GOOGLE-SIGN-IN.md` (the corrected version is on branch `docs/google-sign-in-staging`, not merged yet).
- **Decisions open** in vault `PM/Decisions Log.md`: D-42 questions 1 to 3 and 7, and D-49 (new, this session; D-46 to D-48 are already taken on `origin/eng/vendor-onboarding-slice`, not merged). D-42 questions 8 and 9 were answered by Faizal on 27 Dec (record a failed CIN or bank check without blocking; India account number and IFSC, payment step optional); that answer is on `origin/eng/t-091-bank-details`, not merged, and is not a product owner decision. Nothing is marked Decided.
- **Open question:** what may a seller in `pending_approval` do before approval? A pending seller (TEST) already opens the dashboard locally. Raised as D-49 question 4.
- **Real PAN/GST provider** not chosen. Checks are a stub, so "registration rejects a failed check" is not met.
- **JWT_SECRET and COOKIE_SECRET** fall back to `supersecret` (T-095, High). Unknown whether staging and production set them.

## Next steps

1. Separate task: get GitHub Actions re-enabled (org billing or GitHub Support), then re-run Lint and Build & Integration Test on `main`. Until then, run lint, `http/auth` and `http/permissions` locally and say so in the PR.
2. Owner: confirm staging `NODE_ENV`, and set up staging Google sign-in per `docs/GOOGLE-SIGN-IN.md`.
3. Owner: confirm whether `JWT_SECRET` and `COOKIE_SECRET` are set on staging and production (T-095).
4. Test the new-seller Google path end to end locally, and the generic callback message with `NODE_ENV=staging` (with `NODE_ENV` unset the API counts as development and shows the reason).
5. Decide on `origin/chore/validation-infra`: merge the parts that are wanted (the `.claude` hooks need a decision) or drop it.
6. Review by a supporting role; deliverable link from the owner's folder.

## Gotchas

- Local integration tests: `.env.test` says Postgres on 5432 and the local dev DB is on 5433, so pass `DB_PORT=5433`. CI uses 5432; `.env.test` is unchanged.
- `bun install` rewrites `bun.lock` (`@mercurjs/*` `2.4.2-canary.9` to `canary.10`, T-099). Keep it out of commits.
- Old magento2 module error came from workspace `exports` pointing at unbuilt `.medusa/server` output. Build first.
- `./scripts/dev.sh` does not rebuild packages and Vite caches them: after `bun run build` in `packages/vendor` or `packages/core`, restart `dev.sh`.
- Vendor panel is on **7002** locally (some docs say 7001). For local runs the Google redirect URI must use 7002 (`http://localhost:7002/auth/callback`). Staging uses its own host.
- Restarting servers does not sign you out: the token is in browser `localStorage` and stays valid.
- There is no logout option on `/store-select` (T-100).
- Dev DB holds test sellers `TEST`, `T091 Bank Check` and `UI Click <timestamp>` (all pending approval). Dev DB has only EUR and USD currencies.
- Debug logs (`6a1f93422`): vendor panel logs print in dev builds, or in any build when `localStorage.mercur_debug` is set; the seller route logs at debug level with `LOG_LEVEL=debug`.
