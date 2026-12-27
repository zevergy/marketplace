import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk"
import { MedusaError } from "@medusajs/framework/utils"
import { CreateSellerDTO } from "@mercurjs/types"

import {
  getVerificationProvider,
  runIdentityChecks,
  VerificationProvider,
} from "../../../utils/verification"

export type VerifyRegistrationIdentifiersInput = {
  sellerData: CreateSellerDTO[]
  verification: { pan: string; gstin: string }
}

// [Assumption] Config key only; no value is set, so there is no timeout by default.
export const verificationTimeoutMs = (): number | undefined => {
  const n = Number(process.env.VERIFICATION_TIMEOUT_MS)
  return Number.isFinite(n) && n > 0 ? n : undefined
}

/**
 * Runs before createSellersStep: no seller exists when a check fails or is
 * pending (spec 6.2, 6.3, C-12). On pass, merges the results into
 * metadata.verification. The provider is resolved lazily and can be injected.
 *
 * TODO(D-29): retry limit from config `autocheck_retry_limit` (unset, not enforced).
 * TODO(D-26): claim proof at the future dedupe hit (dedupe is T-009).
 * VO-04 gap: a failed or pending attempt is not persisted; it is only returned
 * in the error body. Needs RegistrationAttempt (T-091/T-009).
 */
export async function verifyRegistrationIdentifiers(
  input: VerifyRegistrationIdentifiersInput,
  provider: VerificationProvider = getVerificationProvider()
): Promise<CreateSellerDTO[]> {
  const res = await runIdentityChecks(provider, input.verification, {
    timeoutMs: verificationTimeoutMs(),
  })

  if (!res.ok) {
    const failed = res.failed!
    const check = res.results[failed]!
    // [Assumption] pending also returns 400, with reason `pending`.
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `${failed} check ${check.outcome === "pending" ? "pending" : "failed"}: ${check.reason_code}`,
      check.outcome === "pending" ? "pending" : check.reason_code
    )
  }

  return input.sellerData.map((s) => ({
    ...s,
    metadata: { ...(s.metadata ?? {}), verification: res.results },
  }))
}

export const verifyRegistrationIdentifiersStep = createStep(
  "verify-registration-identifiers",
  async (input: VerifyRegistrationIdentifiersInput) => {
    return new StepResponse(await verifyRegistrationIdentifiers(input))
  }
)
