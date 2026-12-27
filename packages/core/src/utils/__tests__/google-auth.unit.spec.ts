import { googleAuthModule } from "../google-auth"

const full = {
  GOOGLE_CLIENT_ID: "test-client-id",
  GOOGLE_CLIENT_SECRET: "test-client-secret",
  GOOGLE_CALLBACK_URL: "http://localhost:7001/auth/callback",
}

describe("googleAuthModule", () => {
  it("is off when no Google env vars are set", () => {
    expect(googleAuthModule({})).toBeNull()
  })

  it.each(["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_CALLBACK_URL"])(
    "is off when %s is missing or blank",
    (name) => {
      expect(googleAuthModule({ ...full, [name]: undefined })).toBeNull()
      expect(googleAuthModule({ ...full, [name]: "  " })).toBeNull()
    }
  )

  it("is on when all three env vars are present, and keeps emailpass", () => {
    const mod = googleAuthModule(full)!
    const providers = (mod.options as any).providers

    expect(mod.resolve).toBe("@medusajs/medusa/auth")
    expect(providers.map((p: any) => p.id)).toEqual(["emailpass", "google"])
    expect(providers[0].resolve).toBe("@medusajs/medusa/auth-emailpass")
    expect(providers[1]).toMatchObject({
      resolve: "@medusajs/medusa/auth-google",
      options: {
        clientId: "test-client-id",
        clientSecret: "test-client-secret",
        callbackUrl: "http://localhost:7001/auth/callback",
      },
    })
  })
})
