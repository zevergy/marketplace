import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { MercurFeatureFlags } from "@mercurjs/types"

import { POST } from "../route"

const makeReq = (registrationEnabled: boolean) => {
  const flagRouter = {
    isFeatureEnabled: (key: string) =>
      key === MercurFeatureFlags.SELLER_REGISTRATION && registrationEnabled,
  }
  return {
    validatedBody: {},
    auth_context: { actor_id: "mem_1", actor_type: "member" },
    scope: {
      resolve: (key: string) => {
        if (key === ContainerRegistrationKeys.FEATURE_FLAG_ROUTER) {
          return flagRouter
        }
        throw new Error(`unexpected resolve: ${key}`)
      },
    },
  } as unknown as AuthenticatedMedusaRequest
}

const makeRes = () => {
  const res = {
    json: jest.fn(),
  }
  return res as unknown as MedusaResponse
}

describe("POST /vendor/sellers registration gate", () => {
  it("rejects seller self-registration when the seller_registration flag is off", async () => {
    const req = makeReq(false)

    await expect(POST(req, makeRes())).rejects.toMatchObject({
      type: MedusaError.Types.NOT_ALLOWED,
    })
  })

  it("still rejects with a verification body when the flag is off", async () => {
    const req = makeReq(false)
    ;(req as any).validatedBody = {
      verification: { pan: "ABCPE1234F", gstin: "27ABCPE1234F1ZB" },
    }

    await expect(POST(req, makeRes())).rejects.toMatchObject({
      type: MedusaError.Types.NOT_ALLOWED,
    })
  })
})
