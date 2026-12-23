const SOURCE = /\.(tsx?|jsx?|mjs|cjs)$/
const SPEC = /\.(spec|test)\.tsx?$/

const LINE_RULES = [
  {
    rule: "no-any",
    applies: (file) => /\.tsx?$/.test(file) && !file.endsWith(".d.ts"),
    pattern: /(:\s*any\b|\bas any\b|<any>|\bany\[\]|<any,|,\s*any>)/,
    message: "CLAUDE.md bans `any`",
  },
  {
    rule: "no-ts-suppression",
    applies: (file) => SOURCE.test(file),
    pattern: /^\s*(\/\/|\/?\*)\s*@ts-(ignore|nocheck)\b/,
    message: "fix the type error instead of suppressing it",
  },
  {
    rule: "no-focused-test",
    applies: (file) => SPEC.test(file),
    pattern: /\b(describe|it|test)\.only\s*\(|\bf(describe|it)\s*\(/,
    message: "a focused test silently skips every other test in the file",
  },
  {
    rule: "no-skipped-test",
    applies: (file) => SPEC.test(file),
    pattern: /\b(describe|it|test)\.skip\s*\(|\bx(describe|it)\s*\(/,
    message: "a skipped test proves nothing",
  },
  {
    rule: "no-secret",
    applies: () => true,
    pattern:
      /(sk_live_[0-9a-zA-Z]{16,}|rk_live_[0-9a-zA-Z]{16,}|AKIA[0-9A-Z]{16}|gh[pousr]_[0-9A-Za-z]{36}|xox[abprs]-[0-9A-Za-z-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/,
    message: "looks like a live credential",
  },
]

export const policyViolations = (files, added) => {
  const violations = []

  for (const { file, line, text } of added) {
    for (const { rule, applies, pattern, message } of LINE_RULES) {
      if (applies(file) && pattern.test(text)) {
        violations.push(`${file}:${line} [${rule}] ${message}`)
      }
    }
  }

  for (const file of files) {
    if (/(^|\/)\.env(\.[^/]*)?$/.test(file) && !/\.(template|test|example)$/.test(file)) {
      violations.push(`${file} [no-env-file] env files must not be committed`)
    }
  }

  return violations
}

// HTTP specs need Postgres and boot a server each, so they are reported as
// outstanding rather than counted as passed.
export const outstandingHttp = (files) => {
  const routes = files.filter((file) =>
    /^packages\/(core|plugins\/[^/]+)\/src\/(api|workflows|modules|subscribers|links)\//.test(file) &&
    !file.includes("__tests__")
  )
  const specs = files.filter((file) => /^integration-tests\/http\/.*\.spec\.ts$/.test(file))
  return { needed: routes.length > 0, routes, specs }
}
