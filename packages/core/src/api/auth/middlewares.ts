import {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
  MiddlewareRoute,
} from "@medusajs/framework/http"

type Env = Record<string, string | undefined>

const GENERIC_FAILURE = {
  type: "unauthorized",
  message: "Authentication failed",
}

// Same test Medusa's HTTP loader uses for its dev mode, including the
// "development" default when NODE_ENV is unset.
export const isDevelopment = (env: Env = process.env) =>
  (env.NODE_ENV || "development").startsWith("dev")

/**
 * Medusa's callback route answers a failed provider callback with the
 * provider's own error ("fetch failed", "Could not exchange token, 400", ...).
 * Outside development only a generic message goes out; the error handler still
 * logs the full reason.
 */
export const hideAuthCallbackFailureReason = (
  _req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) => {
  if (isDevelopment()) {
    return next()
  }

  const json = res.json.bind(res)
  res.json = ((body: unknown) =>
    json(res.statusCode === 401 ? GENERIC_FAILURE : body)) as MedusaResponse["json"]

  next()
}

export const authMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/auth/:actor_type/:auth_provider/callback",
    method: ["GET", "POST"],
    middlewares: [hideAuthCallbackFailureReason],
  },
]
