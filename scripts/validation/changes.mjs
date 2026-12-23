import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { existsSync, readFileSync, statSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

export const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../.."
)
export const EVIDENCE = path.join(ROOT, ".validation/last-run.json")

export const git = (...args) =>
  execFileSync("git", args, {
    cwd: ROOT,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  })

const lines = (text) => text.split("\n").filter(Boolean)

export const mergeBase = (base = process.env.VALIDATE_BASE ?? "origin/main") =>
  git("merge-base", "HEAD", base).trim()

export const untrackedFiles = () =>
  lines(git("ls-files", "--others", "--exclude-standard"))

export const changedFiles = (base) =>
  [
    ...new Set([
      ...lines(git("diff", "--name-only", "--no-renames", base)),
      ...untrackedFiles(),
    ]),
  ].sort()

export const isCode = (file) =>
  /\.(tsx?|jsx?|mjs|cjs|json|ya?ml|patch|sh)$/.test(file)

// Hashes contents, not commits, so committing validated work keeps it valid.
export const fingerprint = (base, files) => {
  const hash = createHash("sha256").update(base)
  for (const file of files) {
    const abs = path.join(ROOT, file)
    hash.update(`\0${file}\0`)
    hash.update(
      existsSync(abs) && statSync(abs).isFile() ? readFileSync(abs) : "deleted"
    )
  }
  return hash.digest("hex")
}

export const addedLines = (base) => {
  const added = []
  let file = null
  let line = 0
  for (const row of git("diff", "--unified=0", "--no-renames", "--no-ext-diff", base).split("\n")) {
    if (row.startsWith("+++ ")) {
      file = row.startsWith("+++ b/") ? row.slice(6) : null
    } else if (row.startsWith("@@")) {
      line = Number(/\+(\d+)/.exec(row)[1])
    } else if (file && row.startsWith("+")) {
      added.push({ file, line: line++, text: row.slice(1) })
    }
  }
  for (const untracked of untrackedFiles()) {
    const abs = path.join(ROOT, untracked)
    if (!isCode(untracked) || !statSync(abs).isFile()) continue
    readFileSync(abs, "utf8")
      .split("\n")
      .forEach((text, i) => added.push({ file: untracked, line: i + 1, text }))
  }
  return added
}
