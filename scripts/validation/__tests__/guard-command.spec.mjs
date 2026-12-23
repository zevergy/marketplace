import { spawnSync } from "node:child_process"
import path from "node:path"

import { describe, expect, it } from "vitest"

const HOOK = path.resolve(import.meta.dirname, "../../../.claude/hooks/guard-command.mjs")

const run = (command) =>
  spawnSync(process.execPath, [HOOK], {
    input: JSON.stringify({ tool_input: { command } }),
  }).status

describe("guard-command hook", () => {
  it.each([
    "npm install foo",
    "cd x && yarn add y",
    "bun run test:integration:http",
    "bun run test:integration:http 2>&1 | tail",
    "CI=1 bun run test:integration:http --",
    "git push --force origin x",
  ])("blocks %s", (command) => {
    expect(run(command)).toBe(2)
  })

  it.each([
    "npm view zod",
    'git commit -m "npm install note; yarn add"',
    "bun run test:integration:http -- offer",
    "git push --force-with-lease origin x",
    "bun run test:unit",
  ])("allows %s", (command) => {
    expect(run(command)).toBe(0)
  })
})
