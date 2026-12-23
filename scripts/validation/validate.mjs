import { spawnSync } from "node:child_process"
import { mkdirSync, writeFileSync } from "node:fs"
import path from "node:path"

import {
  addedLines,
  changedFiles,
  EVIDENCE,
  fingerprint,
  git,
  mergeBase,
  ROOT,
} from "./changes.mjs"
import { outstandingHttp, policyViolations } from "./policy.mjs"
import { TYPED_PACKAGES, typeRegressions, writeBaseline } from "./type-ratchet.mjs"

const args = process.argv.slice(2)
const KNOWN = ["--full", "--update-type-baseline"]
const unknown = args.filter((arg) => !KNOWN.includes(arg))
if (unknown.length) {
  console.error(`Unknown option: ${unknown.join(", ")}. Known: ${KNOWN.join(", ")}`)
  process.exit(2)
}

if (args.includes("--update-type-baseline")) {
  await writeBaseline()
  process.exit(0)
}

const full = args.includes("--full")
const base = mergeBase()
const files = changedFiles(base)
const startFingerprint = fingerprint(base, files)

const touchedPackages = TYPED_PACKAGES.filter((pkg) =>
  files.some((file) => file.startsWith(`${pkg}/`))
)
// Every package compiles against the shared types.
const typed =
  full || touchedPackages.includes("packages/types") ? TYPED_PACKAGES : touchedPackages

const command = (cmd, cmdArgs, cwd = ROOT) => () => {
  const result = spawnSync(cmd, cmdArgs, {
    cwd,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
    env: { ...process.env, CI: "1" },
  })
  if (result.error) throw result.error
  return result.status === 0
    ? []
    : [`exit ${result.status}`, `${result.stdout}\n${result.stderr}`.trim().slice(-6000)]
}

const checks = [
  ["policy", () => policyViolations(files, addedLines(base))],
  ["lint", command("bun", ["run", "lint"])],
  ...(full ? [["build", command("bun", ["run", "build"])]] : []),
  ...(typed.length ? [["types", () => typeRegressions(typed)]] : []),
  ["unit:core", command("bun", ["run", "test:unit"])],
  ["unit:vitest", command("bun", ["run", "test:vitest"])],
  ["unit:stripe", command("bun", ["run", "test"], path.join(ROOT, "packages/plugins/stripe-connector"))],
  ["unit:registry", command("bun", ["run", "test"], path.join(ROOT, "packages/registry"))],
]

console.log(`Validating ${files.length} changed files against ${base.slice(0, 8)}\n`)

const results = []
for (const [name, run] of checks) {
  const started = Date.now()
  let problems
  try {
    problems = await run()
  } catch (error) {
    problems = [error.message]
  }
  const seconds = Math.round((Date.now() - started) / 1000)
  const passed = problems.length === 0
  results.push({ name, passed, seconds })
  console.log(`${passed ? "PASS" : "FAIL"}  ${name} (${seconds}s)`)
  if (!passed) console.log(problems.map((problem) => `      ${problem}`).join("\n"))
}

const unchanged = fingerprint(base, changedFiles(base)) === startFingerprint
if (!unchanged) console.log("\nFAIL  files changed while validation was running, run it again")

const http = outstandingHttp(files)
if (http.needed) {
  console.log("\nNOT RUN  HTTP integration specs. This change touches backend code:")
  console.log(http.routes.slice(0, 10).map((file) => `      ${file}`).join("\n"))
  console.log(
    http.specs.length
      ? `      Specs in this change: ${http.specs.join(", ")}`
      : "      No HTTP spec changed. Add one, or say why existing specs cover it."
  )
  console.log("      Run: bun run test:integration:http -- <pattern>, or rely on the PR's CI shards.")
}

const passed = unchanged && results.every((result) => result.passed)
mkdirSync(path.dirname(EVIDENCE), { recursive: true })
writeFileSync(
  EVIDENCE,
  `${JSON.stringify(
    {
      passed,
      fingerprint: startFingerprint,
      head: git("rev-parse", "HEAD").trim(),
      base,
      finishedAt: new Date().toISOString(),
      mode: full ? "full" : "changed",
      results,
      notRun: http.needed ? ["integration:http"] : [],
    },
    null,
    2
  )}\n`
)
console.log(`\n${passed ? "PASSED" : "FAILED"}  evidence: .validation/last-run.json`)
process.exit(passed ? 0 : 1)
