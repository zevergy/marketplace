import { CheckKind, CheckResult, CheckStatus, VerificationProvider } from "./types"
import {
  isValidBankAccount,
  isValidCin,
  isValidGstin,
  isValidIfsc,
  isValidPan,
} from "./validators"

export type StubOverrides = Record<string, CheckStatus>

const STUB_DETAIL = "stub: format valid, not checked against any registry"

/**
 * Format-only provider. Never makes a network call. Not for production.
 * Overrides are keyed by the input value (for bank checks, the account number)
 * and apply only to inputs whose format is valid.
 */
export class StubVerificationProvider implements VerificationProvider {
  constructor(private readonly overrides: StubOverrides = {}) {}

  private result(
    check: CheckKind,
    status: CheckStatus,
    detail?: string
  ): CheckResult {
    return {
      check,
      status,
      provider: "stub",
      source: "stub",
      checkedAt: new Date().toISOString(),
      detail,
    }
  }

  private run(
    check: CheckKind,
    formatOk: boolean,
    key: string,
    invalidDetail: string
  ): Promise<CheckResult> {
    if (!formatOk) {
      return Promise.resolve(this.result(check, "invalid_format", invalidDetail))
    }
    const forced = Object.prototype.hasOwnProperty.call(this.overrides, key)
      ? this.overrides[key]
      : undefined
    if (forced) {
      return Promise.resolve(this.result(check, forced, `stub: forced ${forced}`))
    }
    return Promise.resolve(this.result(check, "verified", STUB_DETAIL))
  }

  verifyPan(pan: string): Promise<CheckResult> {
    return this.run("PAN", isValidPan(pan), pan, "PAN format is invalid")
  }

  verifyGstin(gstin: string): Promise<CheckResult> {
    return this.run("GSTIN", isValidGstin(gstin), gstin, "GSTIN format or checksum is invalid")
  }

  verifyCin(cin: string): Promise<CheckResult> {
    return this.run("CIN", isValidCin(cin), cin, "CIN format is invalid")
  }

  verifyBankAccount(accountNumber: string, ifsc: string): Promise<CheckResult> {
    const accountOk = isValidBankAccount(accountNumber)
    const ifscOk = isValidIfsc(ifsc)
    const detail = !accountOk
      ? "bank account number format is invalid"
      : "IFSC format is invalid"
    return this.run("BANK", accountOk && ifscOk, accountNumber, detail)
  }
}
