import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk"
import { MercurModules } from "@mercurjs/types"

import SellerModuleService from "../../../modules/seller/service"
import {
  getVerificationProvider,
  runCompanyChecks,
  StoredVerification,
  VerificationProvider,
} from "../../../utils/verification"
import { verificationTimeoutMs } from "./verify-registration-identifiers"

export type RecordCompanyChecksInput = {
  seller_id: string
  verification: {
    cin?: string
    bank?: { account_number: string; ifsc: string }
  }
}

/**
 * Runs after createSellersStep. Never throws on a check: a throw would make
 * compensation delete the seller (spec 6.5). Exceptions and timeouts are
 * recorded as pending.
 *
 * TODO(D-18): whether CIN and bank results feed the required documents.
 * TODO(Q-14): whether a pending CIN or bank check blocks KYC submit.
 * TODO(D-29): retry limit and no-CIN exemption are not implemented.
 */
export async function recordCompanyChecks(
  input: RecordCompanyChecksInput,
  service: Pick<SellerModuleService, "listSellers" | "updateSellers">,
  provider?: VerificationProvider
): Promise<StoredVerification> {
  const { cin, bank } = input.verification
  if (!cin && !bank) {
    return {}
  }
  const results = await runCompanyChecks(provider ?? getVerificationProvider(), { cin, bank }, {
    timeoutMs: verificationTimeoutMs(),
  })
  const [seller] = await service.listSellers({ id: input.seller_id })
  const existing = (seller?.metadata?.verification ?? {}) as StoredVerification
  await service.updateSellers({
    id: input.seller_id,
    metadata: { verification: { ...existing, ...results } },
  })
  return results
}

export const recordCompanyChecksStep = createStep(
  "record-company-checks",
  async (input: RecordCompanyChecksInput, { container }) => {
    const service = container.resolve<SellerModuleService>(MercurModules.SELLER)
    return new StepResponse(await recordCompanyChecks(input, service))
  }
)
