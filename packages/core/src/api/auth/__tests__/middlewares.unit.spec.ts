import {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"

import { hideAuthCallbackFailureReason, isDevelopment } from "../middlewares"

describe("isDevelopment", () => {
  it.each(["development", "dev", "develop"])("is true for %s", (env) => {
    expect(isDevelopment({ NODE_ENV: env })).toBe(true)
  })

  it("is true when NODE_ENV is unset, like Medusa's own default", () => {
    expect(isDevelopment({})).toBe(true)
  })

  it.each(["production", "prod", "staging", "test", "Development", " dev"])(
    "is false for %s",
    (env) => {
      expect(isDevelopment({ NODE_ENV: env })).toBe(false)
    }
  )
})

describe("hideAuthCallbackFailureReason", () => {
  const nodeEnv = process.env.NODE_ENV

  afterEach(() => {
    process.env.NODE_ENV = nodeEnv
  })

  const run = (statusCode: number, body: Record<string, unknown>) => {
    const sent: unknown[] = []
    const res = {
      statusCode,
      json: (payload: unknown) => {
        sent.push(payload)
        return res
      },
    }
    const next: MedusaNextFunction = jest.fn()

    hideAuthCallbackFailureReason(
      {} as MedusaRequest,
      res as unknown as MedusaResponse,
      next
    )
    res.json(body)

    expect(next).toHaveBeenCalledTimes(1)
    return sent[0]
  }

  const reason = { type: "unauthorized", message: "fetch failed" }

  it("replaces a 401 body with the generic message in production", () => {
    process.env.NODE_ENV = "production"

    expect(run(401, reason)).toEqual({
      type: "unauthorized",
      message: "Authentication failed",
    })
  })

  it("keeps the reason in development", () => {
    process.env.NODE_ENV = "development"

    expect(run(401, reason)).toEqual(reason)
  })

  it("leaves successful responses alone", () => {
    process.env.NODE_ENV = "production"

    expect(run(200, { token: "t" })).toEqual({ token: "t" })
  })
})
