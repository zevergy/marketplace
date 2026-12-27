import { StubVerificationProvider } from "./stub-provider"
import { VerificationProvider } from "./types"

export function getVerificationProvider(
  env: Record<string, string | undefined> = process.env
): VerificationProvider {
  const name = env.VERIFICATION_PROVIDER || "stub"

  if (name !== "stub") {
    throw new Error(`Verification provider "${name}" is not implemented`)
  }
  if (env.NODE_ENV === "production") {
    throw new Error("The stub verification provider must not run in production")
  }
  return new StubVerificationProvider()
}
