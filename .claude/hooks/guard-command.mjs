import { readFileSync } from "node:fs"

const { tool_input: input } = JSON.parse(readFileSync(0, "utf8"))

// Quoted text and heredocs are data (commit messages, notes), not commands.
const command = (input?.command ?? "")
  .replace(/<<-?\s*(['"]?)(\w+)\1[\s\S]*?\n\s*\2(?=\n|$)/g, "")
  .replace(/'[^']*'|"(?:\\.|[^"\\])*"/g, "''")

const segments = command
  .split(/&&|\|\||[;|\n]/)
  .map((segment) => segment.trim().replace(/^(\w+=\S*\s+)+/, ""))

const RULES = [
  {
    matches: (segment) =>
      /^(npm|pnpm|yarn)\s+(i|install|ci|add|remove|run|test|exec)\b/.test(segment),
    reason: "This repo uses bun only. Use the bun equivalent.",
  },
  {
    matches: (segment) =>
      /^bun\s+(run\s+)?test:integration:http\s*(--\s*)?(\d?>.*)?$/.test(segment),
    reason:
      "This runs every HTTP integration spec. Pass a pattern: bun run test:integration:http -- <pattern>",
  },
  {
    matches: (segment) =>
      /^git\s+push\b/.test(segment) && /\s(--force|-f)(\s|$)/.test(segment),
    reason: "Use --force-with-lease so another session's commits are not overwritten.",
  },
]

const broken = RULES.find(({ matches }) => segments.some(matches))
if (broken) {
  console.error(broken.reason)
  process.exit(2)
}
