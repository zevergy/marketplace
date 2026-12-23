# Validation guide

How a change in this repo is proven, by a person or by an agent.

## The one command

```bash
bun run validate          # before you call a change done
bun run validate --full   # also builds everything and type-checks every package
```

It compares your branch, including uncommitted and untracked files, with
`origin/main`, and writes the result to `.validation/last-run.json`.

| Check | What it catches |
| --- | --- |
| `policy` | New `any`, `@ts-ignore`, `.only`, `.skip`, live credentials, `.env` files. Added lines only |
| `lint` | Oxlint errors |
| `types` | New type errors in the packages you touched |
| `unit:core` | Core plugin specs, including the rule that every admin and vendor route declares a permission |
| `unit:vitest` | Admin, vendor, client, dashboard-sdk, dashboard-shared and messaging specs |
| `unit:stripe`, `unit:registry` | Stripe connector and registry block specs |

HTTP integration specs need Postgres and are slow, so `validate` never runs
them. When a change touches backend code it prints `NOT RUN` with the files
concerned. That is not a pass: run the matching pattern, or wait for the CI
shards.

## Why types use a baseline

The dashboards are bundled by `tsup`, which removes types without checking them,
so they carry existing type errors that `bun run build` does not report.
`scripts/validation/type-baseline.json` records the known count per file and
error code. A count may fall but not rise.

After fixing old errors, lock in the gain with `bun run validate --update-type-baseline`.
Review that diff like code: a number that goes up is a new error being accepted.

## Which test to write

Pick the cheapest level that would fail if the behavior broke.

| You changed | Write |
| --- | --- |
| A calculation or decision (commission, payout amounts, status) | Unit spec beside the source |
| A route, its validator or its permission | HTTP spec under `integration-tests/http/<domain>/<surface>/`, with a case for another seller's data |
| A workflow with compensation | HTTP spec that also covers the failure path |
| Dashboard logic such as schemas and mappers | Vitest spec in that package |
| A flow across screens | Playwright journey in `e2e-tests/journeys`. Keep these few |

A test counts only if you have seen it fail for the right reason. Write it
first, or break the code briefly and watch it go red.

## What agents are held to

`.claude/settings.json` registers two hooks:

- `guard-command.mjs` blocks npm, yarn and pnpm, the unfiltered HTTP suite, and
  plain force-pushes.
- `require-evidence.mjs` runs when the agent stops. If code changed since the
  last passing `validate`, the agent is sent back once to validate or to say what
  is unverified. It reminds; it cannot prove the agent complied.

Hooks are guardrails for honest mistakes, not a security boundary. CI is the
gate that counts, because an agent cannot edit its result.

## Who decides

| Decision | Owner |
| --- | --- |
| Test level, file layout, naming, refactors inside the task | Agent, listed in its summary |
| Public API responses, event payloads, migrations, permissions, money | Agent proposes, a person approves in the PR |
| Push, merge, release, deleting shared files, secrets, production | A person, every time |

## A task from start to finish

1. State the outcome and how you will know it works. One task, one branch, one worktree.
2. Agent writes a failing test, then the change.
3. `bun run validate`.
4. `/mercur-review` for an independent read of the diff.
5. PR. CI repeats the validation and runs the HTTP shards.
6. You read the permissions, money, migration and API parts yourself. Skim the rest.
