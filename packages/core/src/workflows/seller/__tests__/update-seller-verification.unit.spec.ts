import { updateSellersKeepingVerification } from "../steps/update-seller"

const verification = { cin: { status: "passed" }, bank: { status: "pending" } }

// Mimics the Medusa internal service: metadata is only merged when it is
// non-empty, otherwise the value is written as given.
function fakeService(stored: Record<string, unknown> | null) {
  const row: { id: string; metadata: Record<string, unknown> | null } = {
    id: "sel_1",
    metadata: stored,
  }
  return {
    row,
    listSellers: jest.fn(async () => [{ ...row }]),
    updateSellers: jest.fn(async (data: any[]) => {
      for (const u of data) {
        const { id, ...rest } = u
        const present =
          u.metadata && Object.keys(u.metadata).length > 0
        row.metadata = present
          ? { ...(row.metadata ?? {}), ...u.metadata }
          : "metadata" in u
            ? u.metadata
            : row.metadata
        void id
        void rest
      }
      return [{ ...row }]
    }),
  }
}

describe("updateSellersKeepingVerification", () => {
  it.each([
    ["null", { metadata: null }],
    ["empty", { metadata: {} }],
    ["missing", { name: "New name" }],
  ])("keeps metadata.verification when metadata is %s", async (_n, update) => {
    const service = fakeService({ verification, note: "x" })
    await updateSellersKeepingVerification(service as any, { id: "sel_1" }, update as any)
    expect(service.row.metadata?.verification).toEqual(verification)
  })

  it("keeps metadata.verification on a normal metadata update", async () => {
    const service = fakeService({ verification })
    await updateSellersKeepingVerification(service as any, { id: "sel_1" }, {
      metadata: { note: "hello" },
    } as any)
    expect(service.row.metadata).toEqual({ verification, note: "hello" })
  })

  it("does not overwrite verification with caller-supplied value", async () => {
    const service = fakeService({ verification })
    await updateSellersKeepingVerification(service as any, { id: "sel_1" }, {
      metadata: { verification: { cin: { status: "failed" } } },
    } as any)
    expect(service.row.metadata?.verification).toEqual(verification)
  })

  it("adds no metadata when none is stored", async () => {
    const service = fakeService(null)
    await updateSellersKeepingVerification(service as any, { id: "sel_1" }, { name: "n" } as any)
    expect(service.updateSellers).toHaveBeenCalledWith([{ id: "sel_1", name: "n" }])
  })
})

import { VendorUpdateSeller } from "../../../api/vendor/sellers/validators"

describe("VendorUpdateSeller metadata guard", () => {
  it("refuses null metadata", () => {
    expect(VendorUpdateSeller().safeParse({ metadata: null }).success).toBe(false)
  })
  it("refuses the verification key", () => {
    expect(
      VendorUpdateSeller().safeParse({ metadata: { verification: {} } }).success
    ).toBe(false)
  })
  it("accepts empty and normal metadata", () => {
    expect(VendorUpdateSeller().safeParse({ metadata: {} }).success).toBe(true)
    expect(VendorUpdateSeller().safeParse({ metadata: { a: 1 } }).success).toBe(true)
  })
})
