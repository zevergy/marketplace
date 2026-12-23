type Env = Record<string, string | undefined>

const present = (v: string | undefined) => (v ?? "").trim() !== ""

/**
 * Auth module registration that adds Google sign-in next to emailpass.
 * Returns null (module left at Medusa's default, emailpass only) unless
 * GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_CALLBACK_URL are all set.
 * Which actors may use it is set by the route middleware, not here.
 */
export function googleAuthModule(env: Env = process.env) {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_CALLBACK_URL } = env
  if (
    !present(GOOGLE_CLIENT_ID) ||
    !present(GOOGLE_CLIENT_SECRET) ||
    !present(GOOGLE_CALLBACK_URL)
  ) {
    return null
  }

  return {
    resolve: "@medusajs/medusa/auth",
    options: {
      providers: [
        {
          resolve: "@medusajs/medusa/auth-emailpass",
          id: "emailpass",
        },
        {
          resolve: "@medusajs/medusa/auth-google",
          id: "google",
          options: {
            clientId: GOOGLE_CLIENT_ID,
            clientSecret: GOOGLE_CLIENT_SECRET,
            callbackUrl: GOOGLE_CALLBACK_URL,
          },
        },
      ],
    },
  }
}
