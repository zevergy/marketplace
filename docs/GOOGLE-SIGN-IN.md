# Seller sign-in and registration (Google + email) — T-091

How a seller signs in with Google, registers a store with PAN/GSTIN checks,
and gets into the vendor panel. Written against `main` (behaviour checked at
`0d1017ef`). The fixes named below by commit (`bfd240ae`, `3ee5a44f`,
`34e1d123`, `ad2c9cac`, `c451e942`) are all in `main`.

Legend used below:

- **[real]** — the exact path or name used in our code.
- **(illustrative)** — a made-up example value (hosts, codes, ids, secrets).
  Never copy these into config.

## 1. Request sequence (Google sign-in)

```
Seller      Browser (vendor panel :7002)        API (Medusa + Mercur :9000)       Google
  |            |                                    |                             |
  | 1. click "Continue with Google" on /login       |                             |
  |----------->|                                    |                             |
  |            | 2. POST /auth/member/google  [real]|                             |
  |            |    (fetch from panel JS, no body)  |                             |
  |            |----------------------------------->|                             |
  |            |                                    | Medusa google provider:     |
  |            |                                    |  creates + stores `state`   |
  |            |                                    |  builds the Google URL with |
  |            |                                    |  client_id, state and       |
  |            |                                    |  redirect_uri = GOOGLE_CALLBACK_URL
  |            | 3. 200 JSON { location: "https://accounts.google.com/o/oauth2/v2/auth?..." }
  |            |<-----------------------------------|   (JSON body, NOT an HTTP redirect)
  |            | 4. window.location = location      |                             |
  |            |---------------------------------------------------------------->|
  | 5. seller picks / signs in to a Google account                                |
  |<-----------|----------------------------------------------------------------->|
  |            | 6. Google redirects the browser to GOOGLE_CALLBACK_URL           |
  |            |    = vendor panel page /auth/callback  [real route]              |
  |            |    ?code=4/0Abc...example&state=a1ae...example  (illustrative)   |
  |            |<----------------------------------------------------------------|
  |            | 7. AuthCallbackPage calls                                        |
  |            |    GET /auth/member/google/callback?code=...&state=...  [real]   |
  |            |----------------------------------->|                             |
  |            |                                    | 8. check state, then POST   |
  |            |                                    |    code + client_id +       |
  |            |                                    |    client_secret to         |
  |            |                                    |    oauth2.googleapis.com/token
  |            |                                    |---------------------------->|
  |            |                                    | 9. id_token (email, name,   |
  |            |                                    |    sub), verified with      |
  |            |                                    |    Google's public keys     |
  |            |                                    |<----------------------------|
  |            |                                    | 10. find or create the auth |
  |            |                                    |     identity for this Google|
  |            |                                    |     account (by `sub`), sign|
  |            |                                    |     a Medusa JWT            |
  |            | 11. 200 JSON { token }             |                             |
  |            |<-----------------------------------|                             |
  |            | 12. token -> localStorage (mercur_vendor_auth_token)             |
  |            |     read token: actor_id set? -> /store-select                   |
  |            |                 no actor_id  -> /onboarding (email in router state)
```

Key points:

- Steps 2–4: the panel fetches the Google URL from the API and navigates
  itself. Actor type is `member`.
- Step 6: Google only ever talks to the **browser**. It never calls our API.
- Step 8: the `code` is single-use and worthless without the client secret,
  which only the API has.
- Step 10: there is no "look up seller by email". Medusa keys the identity on
  Google's `sub`. The token carries `user_metadata.email` from Google, and
  `actor_id` only once a member exists.
- No cookies. The panel sends the token as `Authorization: Bearer ...`.

## 2. Page flows

### 2a. New seller, Google

```
/login
  └─ "Continue with Google" ─► Google account picker
        └─► /auth/callback  ("Signing you in with Google...")
              └─ token has no actor_id
                 └─► /onboarding   (email = Google email, from token)
                       Step 1 Store details   (store email prefilled with Google email)
                       Step 2 Address         (optional, Skip allowed)
                       Step 3 Company details (REQUIRED: PAN, GSTIN; CIN optional)
                       Step 4 Payment details (optional, Skip allowed; India: account no. + IFSC)
                         └─ "Finish" ─► POST /vendor/sellers  (with verification)
                               ├─ 201 ─► logout ─► /login
                               │          └─ "Continue with Google" again
                               │                └─► /auth/callback
                               │                      └─ token now has actor_id
                               │                         └─► /store-select ─► pick store ─► /
                               └─ 400 ─► toast with the reason, stay on step 4
                                          (go Back to step 3, fix, Finish again)
```

### 2b. Returning seller, Google

```
/login ─► Google ─► /auth/callback ─► (actor_id set) ─► /store-select ─► pick store
   └─► POST /vendor/sellers/select ─► / (dashboard)
```

### 2c. New seller, email + password (for comparison)

```
/register ─► POST /auth/member/emailpass/register ─► /onboarding (email in router state)
   └─► same 4 steps and the same POST /vendor/sellers as 2a
```

### 2d. Error branches

```
/auth/callback with no code (any ?error=... is ignored, never shown)
                                         ──► "Google sign-in failed. Please try again." + "Back to login"
/auth/callback, API callback fails (401) ──► the API's message + "Back to login"
                                             (development: the real reason;
                                              elsewhere: "Authentication failed";
                                              the full reason is always in the API log, see §5)
/onboarding without an email in router state or sessionStorage ──► /login
Any API call answering 401 ──► panel clears the token ──► /login?reason=Unauthorized
```

## 3. Examples (all values illustrative)

Start sign-in:

```http
POST /auth/member/google
→ 200 { "location": "https://accounts.google.com/o/oauth2/v2/auth?client_id=123-abc.apps.googleusercontent.com&redirect_uri=http%3A%2F%2Flocalhost%3A7002%2Fauth%2Fcallback&response_type=code&scope=email+profile+openid&state=a1ae..." }
```

Finish sign-in:

```http
GET /auth/member/google/callback?code=4/0Abc...example&state=a1ae...example
→ 200 { "token": "eyJhbGciOiJIUzI1NiIs..." }
```

Decoded token, first sign-in (no member yet):

```json
{
  "actor_id": "",
  "actor_type": "member",
  "auth_identity_id": "authid_01EXAMPLE",
  "auth_provider": "google",
  "app_metadata": {},
  "user_metadata": { "email": "seller@example.com", "name": "Asha Rao" }
}
```

Decoded token after onboarding (sign in again):

```json
{
  "actor_id": "mem_01EXAMPLE",
  "actor_type": "member",
  "app_metadata": { "member_id": "mem_01EXAMPLE" },
  "user_metadata": { "email": "seller@example.com" }
}
```

Onboarding "Finish":

```http
POST /vendor/sellers
Authorization: Bearer <token without actor_id>
{
  "name": "Test Store", "handle": "test-store", "email": "seller@example.com",
  "currency_code": "inr", "member_email": "seller@example.com",
  "verification": {
    "pan": "ABCPE1234F", "gstin": "27ABCPE1234F1ZB",
    "bank": { "account_number": "123456789012", "ifsc": "HDFC0001234" }
  },
  "payment_details": { "country_code": "in", "holder_name": "Test Store",
    "account_number": "123456789012", "routing_number": "HDFC0001234" }
}
→ 201 { "seller": { "id": "sel_01EXAMPLE", "status": "pending_approval", ... } }
→ 400 { "message": "Invalid request: Field 'verification' is required" }      (old wizard)
→ 400 { "message": "PAN check failed: ..." }                                   (bad PAN)
```

Stored check results (`seller.metadata.verification`, written by the API only):

```json
{
  "PAN":   { "outcome": "pass", "provider": "stub", "attempt_no": 1, "reason_code": "verified" },
  "GSTIN": { "outcome": "pass", "provider": "stub", "attempt_no": 1, "reason_code": "verified" }
}
```

Test identifiers that pass the stub checks: PAN `ABCPE1234F`, GSTIN
`27ABCPE1234F1ZB`, bank account `123456789012` with IFSC `HDFC0001234`.
For India the IFSC is stored in `payment_details.routing_number` (it is the
Indian bank routing code); the bank result is recorded, it never blocks. A GSTIN must embed the PAN (characters 3–12) and pass a
checksum, so made-up GSTINs fail.

## 4. Configuration

API env (`apps/api/.env`). Google sign-in is on only when all three are set;
otherwise only email/password exists (`packages/core/src/utils/google-auth.ts`).

| Variable | Local value |
| --- | --- |
| `GOOGLE_CLIENT_ID` | from the Google Cloud OAuth client |
| `GOOGLE_CLIENT_SECRET` | from the same client (never commit) |
| `GOOGLE_CALLBACK_URL` | `http://localhost:7002/auth/callback` |
| `AUTH_CORS`, `VENDOR_CORS` | must include `http://localhost:7002` |

Google Cloud OAuth client (type "Web application"):

- Authorised redirect URI: exactly `GOOGLE_CALLBACK_URL`.
- Authorised JavaScript origin: the panel origin (harmless; not used by this
  flow).
- While the app is in "Testing", only listed test users can sign in.
- Staging needs its own redirect URI and its own `GOOGLE_CALLBACK_URL`.

Feature flag: `seller_registration` must be on for `POST /vendor/sellers`.

Local ports (from `scripts/dev.sh` and `apps/*/package.json`): API 9000,
admin 7001, **vendor 7002**. Some older docs say vendor 7001; the Google
redirect must use 7002.

### Staging checklist

Do these in order. `<staging-vendor-host>` and `<staging-api-host>` are
placeholders for the real staging hosts; never put real hosts, client ids or
secrets in this repo.

1. **Decide the callback URL.** It is the vendor panel's `/auth/callback`
   route on the staging panel origin: `https://<staging-vendor-host>/auth/callback`.
   This one string is used in steps 2 and 3 and must match character for
   character (scheme, host, port, path, no trailing slash).
2. **Google Cloud OAuth client** (type "Web application"). Use a separate
   client for staging, or add the staging URI to the existing one.
   - Authorised redirect URI: `https://<staging-vendor-host>/auth/callback`.
   - Authorised JavaScript origin: `https://<staging-vendor-host>` (the code
     does not need it; harmless).
   - Consent screen: while in "Testing", add the staging testers under
     Audience. Publishing status for real sellers: confirm with ops.
3. **API environment on staging** (all three, or Google stays off):
   - `GOOGLE_CLIENT_ID`: from the client in step 2.
   - `GOOGLE_CLIENT_SECRET`: from the same client; set it in the staging secret
     store, never in git.
   - `GOOGLE_CALLBACK_URL`: `https://<staging-vendor-host>/auth/callback`.
4. **CORS on the API.** `AUTH_CORS` and `VENDOR_CORS` must include
   `https://<staging-vendor-host>` (`apps/api/medusa-config.ts` reads both).
   The values are origins, so no path.
5. **Vendor panel build.** The panel must be served at the host from step 1
   and point at the staging API: `VITE_MERCUR_BACKEND_URL` or
   `MERCUR_BACKEND_URL` (read in `apps/vendor/vite.config.ts`) set to
   `https://<staging-api-host>`. The `7002` port is a local dev default
   only; the staging port and TLS termination are confirm with ops.
6. **Self-registration flag.** `apps/api/medusa-config.ts` sets
   `featureFlags.seller_registration: true`, so it is on unless staging
   overrides it. To override, the env key is `MEDUSA_FF_SELLER_REGISTRATION`
   (`packages/core/src/feature-flags/seller-registration.ts`); whether
   staging sets it is confirm with ops. Without the flag, `POST /vendor/sellers`
   answers "Seller self-registration is not enabled." and the register link
   is hidden.
7. **Other staging secrets.** `JWT_SECRET` and `COOKIE_SECRET` fall back to
   `supersecret` in `medusa-config.ts` when unset. Confirm with ops that
   staging sets its own.
8. **`NODE_ENV` must be `staging`, not `production`.** `medusa start` sets
   `NODE_ENV` to `production` when it is unset, so set it explicitly on the
   staging API process. In production the stub verification provider throws
   (`packages/core/src/utils/verification/factory.ts`), and seller sign-up
   fails until a real provider exists. Only the exact value `production` is
   refused; `staging` is accepted. Any value other than one starting with
   `dev` also makes the auth callback return the generic "Authentication
   failed" instead of the provider's reason, so staging stays closed there.
9. **Restart.** Env is read when the API process boots
   (`googleAuthModule()` runs at config load), so redeploy or restart the API
   after changing any variable. Rebuild and redeploy the vendor panel after
   changing `VITE_MERCUR_BACKEND_URL`. The deploy mechanism is confirm with ops.
10. **Verify.**
    1. Open `https://<staging-vendor-host>/login` and click "Continue with
       Google". The browser should go to `accounts.google.com`; in the
       address bar `redirect_uri` decodes to the step 1 URL.
    2. Pick a tester account. The browser returns to `/auth/callback`
       ("Signing you in with Google...") and then lands on `/onboarding`
       with the store email prefilled with the Google email.
    3. Finish the wizard (PAN and GSTIN are required, §3 lists values the
       stub provider accepts). `POST /vendor/sellers` answers 201 and the
       seller has status `pending_approval`; check it in the admin panel.
    4. You are sent to `/login`. Sign in with Google again: the callback now
       goes to `/store-select`.

Failure symptoms (more in §5):

| Symptom | Check |
| --- | --- |
| Google page shows `redirect_uri_mismatch` | Step 1/2/3 strings differ (http vs https, host, port, trailing slash). Fix the console entry or `GOOGLE_CALLBACK_URL`, then restart the API |
| "Google sign-in is not available" on clicking the button, or no `location` returned | One of the three vars is missing or empty on the API, so the provider was not registered. Set it and restart |
| Browser blocks the `POST /auth/member/google` call | `AUTH_CORS` lacks the staging panel origin |
| `/auth/callback` shows "Authentication failed" and "Back to login" (401 from the API) | Any failure inside the callback: wrong `GOOGLE_CLIENT_SECRET`, a client id or secret from a different client, a reused or expired `code`, or the API unable to reach `oauth2.googleapis.com`. Staging hides the reason on purpose (step 8); read it in the API server log (see §5, "Seeing the real reason") |
| "access blocked" on the Google page | Account is not a test user while the app is in Testing |
| 400 "Seller self-registration is not enabled." on Finish | `seller_registration` flag is off (step 6) |

## 5. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Callback 401 after ~10 s (panel shows the reason in development, "Authentication failed" elsewhere), API log `info: fetch failed` | The API could not reach `oauth2.googleapis.com` (network, VPN, firewall) | Retry from `/login` (codes are single-use); check network |
| Google page shows `redirect_uri_mismatch` | `GOOGLE_CALLBACK_URL` differs from the console entry | Make them identical, restart the API |
| Google page shows "access blocked" | App in Testing mode, account not a test user | Add the account under Audience |
| Bounced from `/onboarding` to `/login` right after Google | Old callback page did not pass the email | Fixed in `34e1d123`; restart `dev.sh` to clear the Vite cache |
| Onboarding calls 401, then everything 401 | `GET /vendor/sellers` used to 401 without a member and the client drops the token on 401 | Fixed in `ad2c9cac`; rebuild core, restart the API |
| Finish fails: `Field 'verification' is required` | Wizard did not send PAN/GSTIN | Fixed in `c451e942` |
| UI change not visible | `dev.sh` does not rebuild packages; Vite caches the old build | `bun run build` in the package, restart `dev.sh` |
| Restarting `dev.sh` keeps you signed in | Token lives in browser storage and stays valid across API restarts | Expected. Use Back on step 1, or `localStorage.clear(); sessionStorage.clear()` |

### Seeing the real reason

Medusa answers any failure inside the callback with a 401. Since PR #7 the
API (`packages/core/src/api/auth/middlewares.ts`, matcher
`/auth/:actor_type/:auth_provider/callback`) sends the body
`{"type":"unauthorized","message":"Authentication failed"}` unless `NODE_ENV`
starts with `dev` (unset counts as development). The full reason is still
written to the API server log as an `info` line.

- Locally: run the API with `NODE_ENV=development` (the default when unset);
  the panel then shows the provider's own message.
- Staging and anywhere else: the panel only shows the generic message, so read
  the API server log. How logs are collected on staging: confirm with ops.
- The panel never renders `?error=` from the URL. With no `code` in the URL it
  shows its own translated "Google sign-in failed. Please try again."

## 6. Source map

| Piece | File |
| --- | --- |
| Google provider registration | `packages/core/src/utils/google-auth.ts`, `apps/api/medusa-config.ts` |
| Login button + start call | `packages/vendor/src/pages/login/login.tsx`, `packages/vendor/src/hooks/api/auth.tsx` (`useStartGoogleSignIn`) |
| Callback page | `packages/vendor/src/pages/auth-callback/auth-callback.tsx`, route in `packages/vendor/src/get-route-map.tsx` |
| Onboarding wizard | `packages/vendor/src/components/onboarding-wizard/` (`steps/company-step.tsx`, `hooks/use-onboarding.ts`) |
| Seller list for members without a seller | `packages/core/src/api/vendor/sellers/route.ts` (`GET`) |
| Create seller + checks | `packages/core/src/api/vendor/sellers/route.ts` (`POST`), `validators.ts`, `workflows/seller/steps/verify-registration-identifiers.ts`, `utils/verification/` |
| Token wipe on 401 | `packages/client/src/index.ts`, `packages/vendor/src/lib/client/client.ts` |

## 7. Open items

- Checks use the stub provider; no real PAN/GST provider chosen.
- Failed check attempts are not stored (needs a RegistrationAttempt model).
- Google sign-in not configured on staging (follow the staging checklist in §4;
  whether it is already set up there: confirm with ops).
- Verified locally on `main` at `0d1017ef`: the returning-seller Google path
  (sign in, `/store-select`, pick a store, dashboard).
- Not exercised: the new-seller path with a never-registered Google account,
  and the generic "Authentication failed" message on a live run with
  `NODE_ENV=staging`.
