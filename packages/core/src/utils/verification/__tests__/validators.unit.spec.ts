import {
  isValidBankAccount,
  isValidCin,
  isValidGstin,
  isValidIfsc,
  isValidPan,
  panFromGstin,
} from "../validators"

const CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"

// Independent re-implementation used only to derive valid test examples.
function withCheckChar(first14: string): string {
  let sum = 0
  for (let i = 0; i < 14; i++) {
    const prod = CHARS.indexOf(first14[i]) * (i % 2 === 0 ? 1 : 2)
    sum += Math.floor(prod / 36) + (prod % 36)
  }
  return first14 + CHARS[(36 - (sum % 36)) % 36]
}

describe("isValidPan", () => {
  it.each(["ABCPE1234F", "AAPFU0939F", "ABCTD1234Z"])("accepts %s", (v) => {
    expect(isValidPan(v)).toBe(true)
  })

  it.each([
    "ABCXE1234F", // 4th char X is not a holder type
    "ABCDE1234F", // 4th char D is not a holder type
    "abcpe1234f",
    "ABCPE12345",
    "ABCP1234FF",
    "ABCPE1234",
    "ABCPE1234FG",
    "",
  ])("rejects %s", (v) => {
    expect(isValidPan(v)).toBe(false)
  })

  it("accepts every holder-type letter", () => {
    for (const c of "ABCFGHLJPT") {
      expect(isValidPan(`ABC${c}E1234F`)).toBe(true)
    }
  })
})

describe("isValidGstin", () => {
  it("accepts a known valid GSTIN", () => {
    expect(isValidGstin("27AAPFU0939F1ZV")).toBe(true)
  })

  it("accepts GSTINs built with the computed checksum", () => {
    const built = [
      withCheckChar("29ABCPE1234F1Z"),
      withCheckChar("07AAPFU0939F9Z"),
      withCheckChar("37ABCPE1234FAZ"),
      withCheckChar("01ABCTE1234F2Z"),
    ]
    for (const g of built) {
      expect(g).toHaveLength(15)
      expect(isValidGstin(g)).toBe(true)
    }
  })

  it("rejects a wrong check character", () => {
    const good = withCheckChar("29ABCPE1234F1Z")
    const bad = CHARS.split("")
      .filter((c) => c !== good[14])
      .map((c) => good.slice(0, 14) + c)
    for (const g of bad) expect(isValidGstin(g)).toBe(false)
    expect(isValidGstin("27AAPFU0939F1ZA")).toBe(false)
  })

  it("rejects bad state codes", () => {
    expect(isValidGstin(withCheckChar("00ABCPE1234F1Z"))).toBe(false)
    expect(isValidGstin(withCheckChar("38ABCPE1234F1Z"))).toBe(false)
  })

  it("rejects entity digit 0, missing Z, bad PAN part, bad length, lower case", () => {
    expect(isValidGstin(withCheckChar("29ABCPE1234F0Z"))).toBe(false)
    expect(isValidGstin(withCheckChar("29ABCPE1234F1Y"))).toBe(false)
    expect(isValidGstin(withCheckChar("29ABCXE1234F1Z"))).toBe(false)
    expect(isValidGstin("27AAPFU0939F1Z")).toBe(false)
    expect(isValidGstin("27aapfu0939f1zv")).toBe(false)
    expect(isValidGstin("")).toBe(false)
  })
})

describe("panFromGstin", () => {
  it("returns characters 3 to 12", () => {
    expect(panFromGstin("27AAPFU0939F1ZV")).toBe("AAPFU0939F")
  })
})

describe("isValidCin", () => {
  it("accepts a valid CIN", () => {
    expect(isValidCin("U74999MH2015PTC123456")).toBe(true)
    expect(isValidCin("L17110DL1973PLC005679")).toBe(true)
  })

  it.each([
    "X74999MH2015PTC123456",
    "U74999MH2015PTC12345",
    "U7499MH2015PTC1234567",
    "U74999M12015PTC123456",
    "u74999mh2015ptc123456",
    "U74999MH201PTC1234567",
    "U74999MH2015PT1123456",
    "",
  ])("rejects %s", (v) => {
    expect(isValidCin(v)).toBe(false)
  })
})

describe("isValidIfsc", () => {
  it("accepts valid IFSC", () => {
    expect(isValidIfsc("HDFC0001234")).toBe(true)
    expect(isValidIfsc("SBIN0A12B3")).toBe(false) // 10 chars
    expect(isValidIfsc("SBIN0A12B34")).toBe(true)
  })

  it.each(["HDFC1001234", "HDF00001234", "hdfc0001234", "HDFC000123", "HDFC00012345", ""])(
    "rejects %s",
    (v) => {
      expect(isValidIfsc(v)).toBe(false)
    }
  )
})

describe("isValidBankAccount", () => {
  it("accepts 9 to 18 digits", () => {
    expect(isValidBankAccount("123456789")).toBe(true)
    expect(isValidBankAccount("123456789012345678")).toBe(true)
  })

  it.each(["12345678", "1234567890123456789", "12345678a", "1234 56789", "", "-12345678901"])(
    "rejects %s",
    (v) => {
      expect(isValidBankAccount(v)).toBe(false)
    }
  )
})
