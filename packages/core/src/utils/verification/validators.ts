// Pure format validators. No network, no I/O.

const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/
const PAN_HOLDER_TYPES = "ABCFGHLJPT"
const GSTIN_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"
const CIN_RE = /^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/
const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/
const BANK_ACCOUNT_RE = /^[0-9]{9,18}$/

export function isValidPan(pan: string): boolean {
  return PAN_RE.test(pan) && PAN_HOLDER_TYPES.includes(pan[3])
}

function gstinCheckChar(first14: string): string {
  let sum = 0
  for (let i = 0; i < 14; i++) {
    const value = GSTIN_CHARS.indexOf(first14[i])
    const product = value * (i % 2 === 0 ? 1 : 2)
    sum += Math.floor(product / 36) + (product % 36)
  }
  return GSTIN_CHARS[(36 - (sum % 36)) % 36]
}

export function isValidGstin(gstin: string): boolean {
  if (!/^[0-9]{2}[A-Z0-9]{13}$/.test(gstin)) {
    return false
  }
  const state = Number(gstin.slice(0, 2))
  if (state < 1 || state > 37) {
    return false
  }
  if (!isValidPan(gstin.slice(2, 12))) {
    return false
  }
  if (!/^[1-9A-Z]$/.test(gstin[12]) || gstin[13] !== "Z") {
    return false
  }
  return gstin[14] === gstinCheckChar(gstin.slice(0, 14))
}

/** Characters 3 to 12 of a GSTIN (1-based), the embedded PAN. */
export function panFromGstin(gstin: string): string {
  return gstin.slice(2, 12)
}

export function isValidCin(cin: string): boolean {
  return CIN_RE.test(cin)
}

export function isValidIfsc(ifsc: string): boolean {
  return IFSC_RE.test(ifsc)
}

export function isValidBankAccount(accountNumber: string): boolean {
  return BANK_ACCOUNT_RE.test(accountNumber)
}
