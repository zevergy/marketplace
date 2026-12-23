import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk"
import { MercurModules, SellerDTO, UpdateSellerDTO } from "@mercurjs/types"

import SellerModuleService from "../../../modules/seller/service"

type UpdateSellersStepInput = {
  selector: Record<string, unknown>
  update: UpdateSellerDTO
}

type SellerUpdater = Pick<SellerModuleService, "listSellers" | "updateSellers">

/**
 * The stored check results live at metadata.verification and only the
 * server writes them. Every update carries them forward: the internal service
 * writes metadata as given when it is null or empty, which would erase them.
 */
export async function updateSellersKeepingVerification(
  service: SellerUpdater,
  selector: Record<string, unknown>,
  update: UpdateSellerDTO
) {
  const prevSellers = await service.listSellers(selector)
  const sellers = await service.updateSellers(
    prevSellers.map((s) => {
      const stored = s.metadata?.verification
      if (stored === undefined) {
        return { id: s.id, ...update }
      }
      return {
        id: s.id,
        ...update,
        metadata: { ...(update.metadata ?? {}), verification: stored },
      }
    })
  )
  return { sellers, prevSellers }
}

export const updateSellersStep = createStep(
  "update-sellers",
  async ({ selector, update }: UpdateSellersStepInput, { container }) => {
    const service = container.resolve<SellerModuleService>(MercurModules.SELLER)
    const { sellers, prevSellers } = await updateSellersKeepingVerification(
      service,
      selector,
      update
    )

    return new StepResponse(sellers, prevSellers)
  },
  async (prevSellers: SellerDTO[], { container }) => {
    if (!prevSellers) {
      return
    }

    const service = container.resolve<SellerModuleService>(MercurModules.SELLER)
    await service.updateSellers(prevSellers)
  }
)
