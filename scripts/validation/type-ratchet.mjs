import { spawn } from "node:child_process"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"

import { ROOT } from "./changes.mjs"

const BASELINE = path.join(ROOT, "scripts/validation/type-baseline.json")

export const TYPED_PACKAGES = [
  "packages/admin",
  "packages/cli",
  "packages/client",
  "packages/core",
  "packages/create-mercur-app",
  "packages/dashboard-sdk",
  "packages/dashboard-shared",
  "packages/types",
  "packages/vendor",
  "packages/plugins/magento2-connector",
  "packages/plugins/stripe-connector",
]

const typecheck = (pkg) =>
  new Promise((resolve, reject) => {
    const child = spawn(
      path.join(ROOT, "node_modules/.bin/tsc"),
      ["--noEmit", "--pretty", "false", "-p", "."],
      { cwd: path.join(ROOT, pkg) }
    )
    let output = ""
    child.stdout.on("data", (chunk) => (output += chunk))
    child.stderr.on("data", (chunk) => (output += chunk))
    child.on("error", reject)
    child.on("close", (code) => {
      const counts = {}
      const samples = {}
      for (const row of output.split("\n")) {
        const match = /^(.+?)\((\d+),\d+\): error (TS\d+): (.*)$/.exec(row)
        if (!match) continue
        const file = path
          .relative(ROOT, path.resolve(ROOT, pkg, match[1]))
          .split(path.sep)
          .join("/")
        const key = `${file} ${match[3]}`
        counts[key] = (counts[key] ?? 0) + 1
        ;(samples[key] ??= []).push(`${file}:${match[2]} ${match[3]} ${match[4]}`)
      }
      if (code !== 0 && Object.keys(counts).length === 0) {
        reject(new Error(`tsc failed in ${pkg} without file errors:\n${output.slice(0, 2000)}`))
        return
      }
      resolve({ pkg, counts, samples })
    })
  })

const checkAll = async (packages) => {
  const results = []
  for (const pkg of packages) results.push(await typecheck(pkg))
  return results
}

export const typeRegressions = async (packages) => {
  if (!existsSync(path.join(ROOT, "packages/types/dist"))) {
    throw new Error("packages are not built, run `bun run build` first")
  }
  const baseline = JSON.parse(readFileSync(BASELINE, "utf8"))
  const regressions = []
  for (const { counts, samples } of await checkAll(packages)) {
    for (const [key, count] of Object.entries(counts)) {
      const allowed = baseline[key] ?? 0
      if (count > allowed) {
        regressions.push(
          `${key}: ${count} errors, baseline ${allowed}`,
          ...samples[key].slice(0, 5).map((sample) => `    ${sample}`)
        )
      }
    }
  }
  return regressions
}

export const writeBaseline = async () => {
  const merged = {}
  for (const { pkg, counts } of await checkAll(TYPED_PACKAGES)) {
    const total = Object.values(counts).reduce((sum, count) => sum + count, 0)
    console.log(`${pkg}: ${total}`)
    // Admin and vendor both compile some shared sources, with different options.
    for (const [key, count] of Object.entries(counts)) {
      merged[key] = Math.max(merged[key] ?? 0, count)
    }
  }
  const sorted = Object.fromEntries(
    Object.entries(merged).sort(([a], [b]) => (a < b ? -1 : 1))
  )
  writeFileSync(BASELINE, `${JSON.stringify(sorted, null, 2)}\n`)
}
