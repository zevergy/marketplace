export type CheckKind = "PAN" | "GSTIN" | "CIN" | "BANK"

export type CheckStatus =
  | "verified"
  | "invalid_format"
  | "not_found"
  | "mismatch"
  | "error"

export type CheckResult = {
  check: CheckKind
  status: CheckStatus
  provider: string
  source: "stub" | "live"
  /** ISO 8601 timestamp */
  checkedAt: string
  detail?: string
}

/**
 * One interface for PAN, GST, CIN and bank checks. The real provider is not
 * chosen yet; only the implementation behind this interface changes.
 * Call order (PAN before GST at sign-up) is enforced by the caller.
 */
export interface VerificationProvider {
  verifyPan(pan: string): Promise<CheckResult>
  verifyGstin(gstin: string): Promise<CheckResult>
  verifyCin(cin: string): Promise<CheckResult>
  verifyBankAccount(accountNumber: string, ifsc: string): Promise<CheckResult>
}
