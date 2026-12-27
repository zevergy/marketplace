import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework"
import {
  ContainerRegistrationKeys,
  FlagRouter,
  MedusaError,
} from "@medusajs/framework/utils"
import { HttpTypes, MercurFeatureFlags, SellerStatus } from "@mercurjs/types"

import { VendorCreateSellerAccountType } from "./validators"
import { createSellerAccountWorkflow } from "../../../workflows/seller"

export const GET = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse<HttpTypes.VendorSellerMemberListResponse>
) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const memberId = req.auth_context?.actor_id

  // Onboarding calls this before the member exists. A 401 here makes the
  // dashboard client drop the token, so answer with an empty list instead.
  if (!memberId) {
    res.json({
      seller_members: [],
      count: 0,
      offset: req.queryConfig.pagination?.skip ?? 0,
      limit: req.queryConfig.pagination?.take ?? 0,
    })
    return
  }

  const { data: sellerMembers, metadata } = await query.graph({
    entity: "seller_member",
    fields: req.queryConfig.fields,
    filters: {
      member_id: memberId,
      seller: {
        status: {
          $ne: SellerStatus.TERMINATED,
        },
      },
    },
    pagination: req.queryConfig.pagination,
  })

  res.json({
    seller_members: sellerMembers,
    count: metadata!.count,
    offset: metadata!.skip,
    limit: metadata!.take,
  })
}

export const POST = async (
  req: AuthenticatedMedusaRequest<VendorCreateSellerAccountType>,
  res: MedusaResponse<HttpTypes.VendorSellerResponse>
) => {
  const featureFlagRouter = req.scope.resolve<FlagRouter>(
    ContainerRegistrationKeys.FEATURE_FLAG_ROUTER
  )
  if (!featureFlagRouter.isFeatureEnabled(MercurFeatureFlags.SELLER_REGISTRATION)) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Seller self-registration is not enabled."
    )
  }

  const {
    address,
    professional_details,
    payment_details,
    member_email,
    first_name,
    last_name,
    additional_data,
    verification,
    ...sellerData
  } = req.validatedBody

  const memberId = req.auth_context.actor_id || undefined
  const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER)
  logger.debug(
    `[seller-registration] creating seller handle=${sellerData.handle} existing_member=${!!memberId}`
  )

  if (!memberId && !member_email) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "member_email is required when creating a seller without an existing member"
    )
  }

  const { result: seller } = await createSellerAccountWorkflow(req.scope).run({
    input: {
      auth_identity_id: req.auth_context.auth_identity_id,
      member_id: memberId,
      seller: sellerData,
      member_email,
      first_name: first_name ?? undefined,
      last_name: last_name ?? undefined,
      address,
      professional_details,
      payment_details,
      verification,
      additional_data,
    },
  })

  logger.debug(
    `[seller-registration] seller created id=${seller.id} status=${seller.status}`
  )

  res.status(201).json({ seller })
}
