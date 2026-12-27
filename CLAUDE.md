# CLAUDE.md -- Quick Reference for Claude Code

## Required Reading

@docs/PRODUCT.md
@docs/ARCHITECTURE.md
@docs/UI-ARCHITECTURE.md

## Skills

- **Design → code (Figma)**: when the task is turning a Figma design into dashboard UI code — the user shares a `figma.com` URL, selects a Figma node, or asks to "convert / implement / build this design / screen / mockup" in `packages/admin` or `packages/vendor` — load the `figma-ui` skill at `.claude/skills/figma-ui/SKILL.md` first. It reads the design from the Figma MCP (`get_screenshot` as the source of truth, `get_metadata` for structure) and maps it onto the design-system conventions in its `references/` (`components.md`, `spacing.md`, `patterns.md`) before writing JSX. Gate: `bun run lint` + `bun run build` stay green.
- **Review (`/mercur-review`)**: before opening a PR, or when asked to review / QA a change or make it "match Medusa", load `.claude/skills/mercur-review/SKILL.md`. It runs independent reviewer agents (Medusa patterns, dashboard patterns, technical QA, security, taste) against `references/`, triages findings into actionable / nit / ambiguous, fixes the actionable ones, verifies them by running checks, and loops up to 3 rounds.

## Project Overview

Mercur.js is open source marketplace platform repository built using Medusa.js + Typescript + React. It adds a marketplace layer on top of Medusa.js. This repository is designed for long-running coding-agent work. The goal is not to maximize raw code output. The goal is to leave the repo in a state where the next session can continue without guessing.

## Build & Run

```bash
bun install        # Install dependencies
bun run lint      # Type-check without emitting
bun run build      # Compile all packages
bun run dev        # Build + launch api, admin + vendor panels
bun run test:integration:tests       # Run integration tests
```

## Project Structure

- `packages/core` - Medusa.js plugin with core marketplace logic
- `packages/cli` - Mercur CLI
- `packages/client` - Type-safe fetch wrapper for the Mercur API
- `packages/types` - Shared TypeScript type definitions
- `packages/dashboard-sdk` - Vite plugin and types for extending admin/vendor panels
- `packages/dashboard-shared` - Shared dashboard primitives consumed by admin + vendor
- `packages/admin` - Admin panel UI package
- `packages/vendor` - Vendor panel UI package
- `packages/registry` - Private workspace for the Mercur blocks registry
- `packages/plugins/stripe-connector` - Stripe connector plugin: Stripe payment provider, Stripe Connect payout provider, admin and vendor Stripe screens
- `apps/api` - Starter Medusa server wired to `@mercurjs/core`
- `apps/admin-test` - Starter admin Vite app (port 7001 via `bun run dev` / `scripts/dev.sh`)
- `apps/vendor` - Starter vendor Vite app (port 7002 via `bun run dev` / `scripts/dev.sh`; the Google OAuth redirect URI uses this port)
- `apps/docs` - Documentation site (Mintlify)
- `integration-tests` - Cross-package Jest integration suites

## Commands

- ALWAYS use `bun` (never npm, yarn, or pnpm)
- NEVER run `bun run test:integration:http` (runs all packages). Use `bun run test:integration:http -- <pattern>`
- Run locally only the integration specs for the endpoints you touched. For a repo-wide check, open the PR and read the integration-test jobs there instead of running broad patterns locally: the full suite takes far too long on a laptop, and CI is the source of truth

## Testing a Worktree

When the user asks to test a worktree (e.g. "test this worktree", "run this worktree", "spin up <worktree-name>"):

1. Run `./scripts/dev-worktree.sh <worktree-name>` in the background (e.g. `./scripts/dev-worktree.sh spec013-cont`).
2. Once the apps are up, return these URLs to the user:
   - API: http://localhost:9000
   - Admin: http://localhost:7000
   - Vendor: http://localhost:7001

## Writing Code

- NEVER use `any`.
- Do NOT generate AI-like comments. Avoid narrating what the code does,
  explaining the obvious, or leaving tutorial-style commentary. Only add a
  comment when it captures genuinely non-obvious intent (a workaround, a gotcha,
  a "why" that the code can't express). Code must read as human-authored.

## Testing

- Tests use Jest;
- Use `medusaIntegrationTestRunner` from `@medusajs/test-utils`.
- Helpers for creating admin users, sellers, customers are in the `integration-tests/helpers`
- Tests are splitted by different endpoint groups: `admin`, `vendor`, `store`. Example: `http/product/vendor/product.spec.ts`, `http/product/admin/product.spec.ts`.

## Important Development Notes

- Bug fixes and new features MUST include tests
- For bug fixes: if the issue is reproducible in a test, write a failing test first, then implement the fix
- Ensure `bun run build` passes before finishing
- DO NOT COMMIT unless the user explicitly asks
- Conventional Commits: `feat(scope):`, `fix(scope):`, `docs:`, `chore:`. Use `!` for breaking changes (e.g. `feat(auth)!:`)
- Create branches following the convention `<type>/<feature>`, where `<type>` matches the Conventional Commit types (`feat`, `fix`, `docs`, `chore`, etc.) and `<feature>` is a short kebab-case description of the work (e.g. `feat/vendor-payouts`, `fix/order-split-rounding`)
- NEVER name branches or worktrees after the coding agent (`claude`, `claude/...`, `codex`, etc.) or with random/auto-generated names. Branch AND worktree names MUST follow the `<type>/<feature>` convention above and describe the actual work
- PRs target `main`
- NEVER mention AI coding assistants (Claude, Claude Code, Codex, Copilot, Cursor, etc.) in commit messages, PR titles, or PR descriptions. No `Co-Authored-By: Claude` trailers, no "Generated with Claude Code" footers, no "🤖" markers. Commits and PRs must read as human-authored.

## Startup Workflow

Before writing code:

1. Confirm the working directory with `pwd`.
2. Read `session-handoff.md` for the current state, blockers and next step.
3. Read the ZEVERGY-Vault task note for the task you are on
   (`../ZEVERGY-Vault/Tasks/T-xxx ....md`): scope, "Done when" and progress.
4. Review recent commits with `git log --oneline -5`.
5. If the baseline build is broken, fix that first. Do not stack new work on
   top of a broken starting state.

## Where state lives

One home per kind of fact. Do not copy it elsewhere.

| Question | Home |
| --- | --- |
| Status of a task, what is done and left | ZEVERGY-Vault task note in `Tasks/` |
| What is decided or still open | ZEVERGY-Vault `PM/Decisions Log.md` (never mark anything Decided) |
| Where the last session stopped, blockers, gotchas | `session-handoff.md` (this repo) |
| How a feature works | Docs in `docs/` and `apps/docs/` |

## Working Rules

- Work on one task at a time and stay within its scope unless a blocker forces
  a narrow supporting fix.
- Do not mark work done just because code was added: the verification must
  have run.
- Do not silently change verification rules during implementation.
- Prefer durable repo artifacts over chat summaries.

## Definition Of Done

- the target behavior is implemented
- the verification actually ran, and the evidence is in the vault task note
- `bun run build` passes
- docs that describe the changed behavior are updated
- the repository remains restartable from the standard startup path

## End Of Session

1. Rewrite `session-handoff.md`: current state, what changed, what is not
   verified, blockers, next steps. Keep it short; git history keeps the past.
2. Write back to ZEVERGY-Vault on a branch from its `origin/main`, then open a
   pull request (the curator merges): update the task note (status `todo` /
   `in-progress` / `review` / `done` plus a dated progress section), add new
   open questions to `PM/Decisions Log.md`, add a short entry to
   `Ledger/progress.md`.
3. Commit once the work is in a safe state.
