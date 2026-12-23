import { getVerificationProvider } from "../factory"
import { StubVerificationProvider } from "../stub-provider"

describe("getVerificationProvider", () => {
  it("defaults to the stub", () => {
    expect(getVerificationProvider({})).toBeInstanceOf(StubVerificationProvider)
    expect(getVerificationProvider({ NODE_ENV: "development" })).toBeInstanceOf(
      StubVerificationProvider
    )
  })

  it("returns the stub when asked for it", () => {
    expect(
      getVerificationProvider({ VERIFICATION_PROVIDER: "stub", NODE_ENV: "test" })
    ).toBeInstanceOf(StubVerificationProvider)
  })

  it("throws for an unknown provider", () => {
    expect(() => getVerificationProvider({ VERIFICATION_PROVIDER: "acme" })).toThrow(
      /not implemented/
    )
  })

  it("throws for the stub in production, including the default", () => {
    expect(() => getVerificationProvider({ NODE_ENV: "production" })).toThrow(
      /must not run in production/
    )
    expect(() =>
      getVerificationProvider({ NODE_ENV: "production", VERIFICATION_PROVIDER: "stub" })
    ).toThrow(/must not run in production/)
  })
})
