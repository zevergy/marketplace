import { existsSync, readFileSync } from "node:fs"

import {
  changedFiles,
  EVIDENCE,
  fingerprint,
  isCode,
  mergeBase,
} from "../../scripts/validation/changes.mjs"

const input = JSON.parse(readFileSync(0, "utf8"))

// Ask once per stop. An agent that is blocked must still be able to say so.
if (input.stop_hook_active) process.exit(0)

let base
let files
try {
  base = mergeBase()
  files = changedFiles(base)
} catch {
  process.exit(0)
}

if (!files.some(isCode)) process.exit(0)

const evidence = existsSync(EVIDENCE) ? JSON.parse(readFileSync(EVIDENCE, "utf8")) : null
const current = evidence?.fingerprint === fingerprint(base, files)

if (current && evidence.passed) process.exit(0)

const state = !evidence
  ? "has never been validated"
  : current
    ? "failed its last validation"
    : "changed after its last validation"

console.error(
  `The code on this branch ${state}. If the work is finished, run \`bun run validate\` and fix what fails. ` +
    "If it is not finished, or you only answered a question, say plainly what is unverified and stop."
)
process.exit(2)
