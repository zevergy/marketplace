import { StubVerificationProvider } from "../stub-provider"

const PAN = "ABCPE1234F"
const GSTIN = "27AAPFU0939F1ZV"
const CIN = "U74999MH2015PTC123456"
const ACCOUNT = "123456789012"
const IFSC = "HDFC0001234"

describe("StubVerificationProvider", () => {
  const stub = new StubVerificationProvider()

  it("verifies valid inputs with source stub", async () => {
    const results = await Promise.all([
      stub.verifyPan(PAN),
      stub.verifyGstin(GSTIN),
      stub.verifyCin(CIN),
      stub.verifyBankAccount(ACCOUNT, IFSC),
    ])
    expect(results.map((r) => r.check)).toEqual(["PAN", "GSTIN", "CIN", "BANK"])
    for (const r of results) {
      expect(r.status).toBe("verified")
      expect(r.source).toBe("stub")
      expect(r.provider).toBe("stub")
      expect(r.detail).toBe("stub: format valid, not checked against any registry")
      expect(new Date(r.checkedAt).toISOString()).toBe(r.checkedAt)
    }
  })

  it("returns invalid_format for invalid inputs", async () => {
    const results = await Promise.all([
      stub.verifyPan("bad"),
      stub.verifyGstin("27AAPFU0939F1ZA"),
      stub.verifyCin("bad"),
      stub.verifyBankAccount("12", IFSC),
      stub.verifyBankAccount(ACCOUNT, "bad"),
    ])
    for (const r of results) {
      expect(r.status).toBe("invalid_format")
      expect(r.source).toBe("stub")
      expect(r.detail).not.toBe("stub: format valid, not checked against any registry")
    }
  })

  it("applies overrides to valid inputs", async () => {
    const forced = new StubVerificationProvider({
      [PAN]: "not_found",
      [GSTIN]: "mismatch",
      [CIN]: "error",
      [ACCOUNT]: "not_found",
    })
    expect((await forced.verifyPan(PAN)).status).toBe("not_found")
    expect((await forced.verifyGstin(GSTIN)).status).toBe("mismatch")
    expect((await forced.verifyCin(CIN)).status).toBe("error")
    expect((await forced.verifyBankAccount(ACCOUNT, IFSC)).status).toBe("not_found")
    expect((await forced.verifyPan("ABCPE9999F")).status).toBe("verified")
  })

  it("never makes a network call", async () => {
    const original = (globalThis as any).fetch
    const spy = jest.fn()
    ;(globalThis as any).fetch = spy
    await stub.verifyPan(PAN)
    await stub.verifyGstin(GSTIN)
    ;(globalThis as any).fetch = original
    expect(spy).not.toHaveBeenCalled()
  })
})
