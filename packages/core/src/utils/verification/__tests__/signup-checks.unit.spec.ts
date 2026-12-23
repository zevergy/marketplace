import { runCompanyChecks, runIdentityChecks, toOutcome } from "../signup-checks"
import { StubVerificationProvider } from "../stub-provider"
import { CheckResult, CheckStatus, VerificationProvider } from "../types"

const PAN = "ABCPE1234F"
const GSTIN = "27ABCPE1234F1ZB"
const OTHER_PAN_GSTIN = "29AAACR5055K1Z3" // valid checksum, embedded PAN AAACR5055K
const CIN = "U12345MH2020PTC123456"
const ACCOUNT = "123456789012"
const IFSC = "HDFC0001234"

const spyProvider = (inner: VerificationProvider = new StubVerificationProvider()) => {
  const calls: string[] = []
  const wrap =
    <A extends unknown[]>(name: string, fn: (...a: A) => Promise<CheckResult>) =>
    (...a: A) => {
      calls.push(name)
      return fn(...a)
    }
  const provider: VerificationProvider = {
    verifyPan: wrap("PAN", inner.verifyPan.bind(inner)),
    verifyGstin: wrap("GSTIN", inner.verifyGstin.bind(inner)),
    verifyCin: wrap("CIN", inner.verifyCin.bind(inner)),
    verifyBankAccount: wrap("BANK", inner.verifyBankAccount.bind(inner)),
  }
  return { provider, calls }
}

describe("toOutcome", () => {
  it.each<[CheckStatus, string]>([
    ["verified", "pass"],
    ["invalid_format", "fail"],
    ["not_found", "fail"],
    ["mismatch", "fail"],
    ["error", "pending"],
  ])("maps %s to %s", (status, outcome) => {
    expect(toOutcome(status)).toBe(outcome)
  })
})

describe("runIdentityChecks", () => {
  it("passes a valid PAN and GSTIN pair and records PAN then GSTIN", async () => {
    const { provider, calls } = spyProvider()
    const res = await runIdentityChecks(provider, { pan: PAN, gstin: GSTIN })
    expect(res.ok).toBe(true)
    expect(res.results.PAN).toMatchObject({ outcome: "pass", provider: "stub", source: "stub", attempt_no: 1 })
    expect(res.results.GSTIN).toMatchObject({ outcome: "pass" })
    expect(typeof res.results.PAN.checked_at).toBe("string")
    expect(calls).toEqual(["PAN", "GSTIN"])
  })

  it("does not call the GSTIN check when PAN fails", async () => {
    const { provider, calls } = spyProvider()
    const res = await runIdentityChecks(provider, { pan: "BAD", gstin: GSTIN })
    expect(res.ok).toBe(false)
    expect(res.failed).toBe("PAN")
    expect(res.results.PAN.outcome).toBe("fail")
    expect(res.results.GSTIN).toBeUndefined()
    expect(calls).toEqual(["PAN"])
  })

  it("refuses a bad GSTIN checksum as invalid_format with no GST provider call", async () => {
    const { provider, calls } = spyProvider()
    const res = await runIdentityChecks(provider, { pan: PAN, gstin: "27ABCPE1234F1ZC" })
    expect(res.ok).toBe(false)
    expect(res.failed).toBe("GSTIN")
    expect(res.results.GSTIN).toMatchObject({ outcome: "fail", reason_code: "invalid_format" })
    expect(calls).toEqual(["PAN"])
  })

  it("fails with pan_mismatch when the GSTIN embeds a different PAN, with no GST call", async () => {
    const { provider, calls } = spyProvider()
    const res = await runIdentityChecks(provider, { pan: PAN, gstin: OTHER_PAN_GSTIN })
    expect(res.ok).toBe(false)
    expect(res.failed).toBe("GSTIN")
    expect(res.results.GSTIN).toMatchObject({ outcome: "fail", reason_code: "pan_mismatch" })
    expect(calls).toEqual(["PAN"])
  })

  it("treats a provider error on PAN as pending, not pass", async () => {
    const { provider, calls } = spyProvider(new StubVerificationProvider({ [PAN]: "error" }))
    const res = await runIdentityChecks(provider, { pan: PAN, gstin: GSTIN })
    expect(res.ok).toBe(false)
    expect(res.failed).toBe("PAN")
    expect(res.results.PAN.outcome).toBe("pending")
    expect(calls).toEqual(["PAN"])
  })

  it("treats a provider error on GSTIN as pending, not pass", async () => {
    const { provider } = spyProvider(new StubVerificationProvider({ [GSTIN]: "error" }))
    const res = await runIdentityChecks(provider, { pan: PAN, gstin: GSTIN })
    expect(res.ok).toBe(false)
    expect(res.failed).toBe("GSTIN")
    expect(res.results.PAN.outcome).toBe("pass")
    expect(res.results.GSTIN.outcome).toBe("pending")
  })

  it("maps a throwing provider to pending", async () => {
    const { provider } = spyProvider()
    provider.verifyPan = () => Promise.reject(new Error("boom"))
    const res = await runIdentityChecks(provider, { pan: PAN, gstin: GSTIN })
    expect(res.ok).toBe(false)
    expect(res.results.PAN).toMatchObject({ outcome: "pending", reason_code: "provider_error" })
  })

  it("maps a hanging provider to pending after timeoutMs", async () => {
    const { provider } = spyProvider()
    provider.verifyPan = () => new Promise<CheckResult>(() => {})
    const res = await runIdentityChecks(provider, { pan: PAN, gstin: GSTIN }, { timeoutMs: 20 })
    expect(res.ok).toBe(false)
    expect(res.results.PAN).toMatchObject({ outcome: "pending", reason_code: "timeout" })
  })
})

describe("runCompanyChecks", () => {
  it("records a CIN not_found as fail and a bank error as pending without throwing", async () => {
    const { provider } = spyProvider(
      new StubVerificationProvider({ [CIN]: "not_found", [ACCOUNT]: "error" })
    )
    const res = await runCompanyChecks(
      provider,
      { cin: CIN, bank: { account_number: ACCOUNT, ifsc: IFSC } },
      { timeoutMs: 1000 }
    )
    expect(res.CIN).toMatchObject({ outcome: "fail", reason_code: "not_found" })
    expect(res.BANK).toMatchObject({ outcome: "pending", reason_code: "error" })
  })

  it("skips checks whose input is absent", async () => {
    const { provider, calls } = spyProvider()
    const res = await runCompanyChecks(provider, {}, { timeoutMs: 1000 })
    expect(res).toEqual({})
    expect(calls).toEqual([])
  })

  it("maps a hanging provider to pending after timeoutMs and a throw to pending", async () => {
    const { provider } = spyProvider()
    provider.verifyCin = () => new Promise<CheckResult>(() => {})
    provider.verifyBankAccount = () => {
      throw new Error("sync boom")
    }
    const res = await runCompanyChecks(
      provider,
      { cin: CIN, bank: { account_number: ACCOUNT, ifsc: IFSC } },
      { timeoutMs: 20 }
    )
    expect(res.CIN).toMatchObject({ outcome: "pending", reason_code: "timeout" })
    expect(res.BANK).toMatchObject({ outcome: "pending", reason_code: "provider_error" })
  })

  it("calls CIN before BANK, after PAN and GSTIN in a full run", async () => {
    const { provider, calls } = spyProvider()
    await runIdentityChecks(provider, { pan: PAN, gstin: GSTIN })
    await runCompanyChecks(
      provider,
      { cin: CIN, bank: { account_number: ACCOUNT, ifsc: IFSC } },
      { timeoutMs: 1000 }
    )
    expect(calls).toEqual(["PAN", "GSTIN", "CIN", "BANK"])
  })
})
