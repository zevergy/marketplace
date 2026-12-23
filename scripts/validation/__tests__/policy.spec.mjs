import { describe, expect, it } from "vitest"

import { outstandingHttp, policyViolations } from "../policy.mjs"

const check = (file, text) => policyViolations([file], [{ file, line: 1, text }])

describe("policyViolations", () => {
  it.each([
    ["src/a.ts", "const x: any = 1", "no-any"],
    ["src/a.tsx", "return value as any", "no-any"],
    ["src/a.ts", "const x: Record<string, any> = {}", "no-any"],
    ["src/a.ts", "// @ts-ignore", "no-ts-suppression"],
    ["src/a.spec.ts", 'it.only("x", () => {})', "no-focused-test"],
    ["src/a.spec.ts", 'describe.skip("x", () => {})', "no-skipped-test"],
    ["README.md", `key: ${"sk_live_"}${"a1".repeat(12)}`, "no-secret"],
  ])("flags %s: %s", (file, text, rule) => {
    expect(check(file, text).join()).toContain(`[${rule}]`)
  })

  it.each([
    ["src/a.ts", "const company: anyOf = 1"],
    ["src/a.ts", "// matches any of these"],
    ["src/a.ts", "const x: unknown = 1"],
    ["src/a.spec.ts", 'it("runs", () => {})'],
    ["docs/a.md", "never write `as any`"],
  ])("allows %s: %s", (file, text) => {
    expect(check(file, text)).toEqual([])
  })

  it("rejects env files but allows templates", () => {
    expect(policyViolations(["apps/api/.env.staging"], [])).toHaveLength(1)
    expect(policyViolations(["apps/api/.env.template", "x/.env.test"], [])).toEqual([])
  })
})

describe("outstandingHttp", () => {
  it("asks for HTTP specs on backend code, not on dashboards or unit specs", () => {
    expect(outstandingHttp(["packages/core/src/api/vendor/x/route.ts"]).needed).toBe(true)
    expect(outstandingHttp(["packages/admin/src/app.tsx"]).needed).toBe(false)
    expect(outstandingHttp(["packages/core/src/api/__tests__/a.unit.spec.ts"]).needed).toBe(false)
  })
})
