import { CheckKind, CheckResult, CheckStatus, VerificationProvider } from "./types"
import { isValidGstin, panFromGstin } from "./validators"

// Pure orchestration of the sign-up checks. No container, no I/O of its own.
// Spec 5.2 subset: stored at seller.metadata.verification until CheckResult exists.

export type CheckOutcome = "pass" | "fail" | "pending"

export type StoredCheck = {
  outcome: CheckOutcome
  reason_code: string
  provider: string
  source: "stub" | "live"
  checked_at: string
  attempt_no: number
}

export type StoredVerification = Partial<Record<CheckKind, StoredCheck>>

export type CheckRunOptions = {
  /** Provider calls slower than this become pending. Unset means no timeout. */
  timeoutMs?: number
}

/** IDP-14: only `verified` is a pass. An unknown status is never a pass. */
export function toOutcome(status: CheckStatus): CheckOutcome {
  switch (status) {
    case "verified":
      return "pass"
    case "invalid_format":
    case "not_found":
    case "mismatch":
      return "fail"
    default:
      return "pending"
  }
}

const fromResult = (r: CheckResult): StoredCheck => ({
  outcome: toOutcome(r.status),
  reason_code: r.status,
  provider: r.provider,
  source: r.source,
  checked_at: r.checkedAt,
  attempt_no: 1,
})

const local = (outcome: CheckOutcome, reason_code: string): StoredCheck => ({
  outcome,
  reason_code,
  provider: "local",
  source: "stub",
  checked_at: new Date().toISOString(),
  attempt_no: 1,
})

async function safely(
  call: () => Promise<CheckResult>,
  timeoutMs?: number
): Promise<StoredCheck> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const work = Promise.resolve().then(call)
    if (!timeoutMs) {
      return fromResult(await work)
    }
    const timeout = new Promise<"timeout">((resolve) => {
      timer = setTimeout(() => resolve("timeout"), timeoutMs)
    })
    const raced = await Promise.race([work, timeout])
    if (raced === "timeout") {
      // The late result is ignored; swallow its rejection.
      work.catch(() => undefined)
      return local("pending", "timeout")
    }
    return fromResult(raced)
  } catch {
    return local("pending", "provider_error")
  } finally {
    if (timer) {
      clearTimeout(timer)
    }
  }
}

export type IdentityChecksResult = {
  ok: boolean
  failed?: "PAN" | "GSTIN"
  results: { PAN: StoredCheck; GSTIN?: StoredCheck }
}

/**
 * PAN (provider), GSTIN format (local, IDP-12), PAN-in-GSTIN cross-check
 * (local), GSTIN (provider). Stops at the first check that is not a pass.
 */
export async function runIdentityChecks(
  provider: VerificationProvider,
  input: { pan: string; gstin: string },
  options: CheckRunOptions = {}
): Promise<IdentityChecksResult> {
  const PAN = await safely(() => provider.verifyPan(input.pan), options.timeoutMs)
  if (PAN.outcome !== "pass") {
    return { ok: false, failed: "PAN", results: { PAN } }
  }
  if (!isValidGstin(input.gstin)) {
    return {
      ok: false,
      failed: "GSTIN",
      results: { PAN, GSTIN: local("fail", "invalid_format") },
    }
  }
  if (panFromGstin(input.gstin) !== input.pan) {
    return {
      ok: false,
      failed: "GSTIN",
      results: { PAN, GSTIN: local("fail", "pan_mismatch") },
    }
  }
  const GSTIN = await safely(() => provider.verifyGstin(input.gstin), options.timeoutMs)
  return GSTIN.outcome === "pass"
    ? { ok: true, results: { PAN, GSTIN } }
    : { ok: false, failed: "GSTIN", results: { PAN, GSTIN } }
}

/** CIN then bank. Never throws on a check; failures and outages are recorded. */
export async function runCompanyChecks(
  provider: VerificationProvider,
  input: { cin?: string; bank?: { account_number: string; ifsc: string } },
  options: CheckRunOptions = {}
): Promise<Pick<StoredVerification, "CIN" | "BANK">> {
  const results: Pick<StoredVerification, "CIN" | "BANK"> = {}
  if (input.cin) {
    results.CIN = await safely(() => provider.verifyCin(input.cin!), options.timeoutMs)
  }
  if (input.bank) {
    const { account_number, ifsc } = input.bank
    results.BANK = await safely(
      () => provider.verifyBankAccount(account_number, ifsc),
      options.timeoutMs
    )
  }
  return results
}
