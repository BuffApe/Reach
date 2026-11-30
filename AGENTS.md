# AGENTS.md

Rules for anyone working in this repository, human or AI agent.

This public repository ships the product without its working plan: `plan/` holds only `places.json`. A change you propose starts as a discussion; the plan files below describe how the team works.

## Keep it simple

Efficient, fast, easy to understand and simple: that is what makes a product lovable. Add only what solves a real problem today, with the fewest moving parts. Complexity is the product's to add, one feature at a time.

## This is a BuffCore product

- **Who does what:** `plan/agents.md` names the default agent, work assignments and level; `ape who [work] --json` and MCP's `agents_who` read the same choices and safeguards.
- **Read what the task needs, not every document:** `buffcore.config.ts` (what's turned on), `ape mcp` or `pnpm ape manifest` (what exists), and the skill for the job (see Skills, below).
- **The plan is in `plan/`:** the milestones in `plan/roadmap.md`, one file per change in `plan/changes/`. Build a change on its branch (`change/C-012-sms-inbox`), with the `Change:` and `Task:` trailers on each commit; `pnpm ape change <id>` gives its context and `--check` runs its checks (the `ape-plan-change` skill).
- **The process is the source of truth:** the brief (`plan/brief.md`), the journeys (`plan/journeys.md`), the design system (`design/`) and the working prototype. A change starts there; the build reads them. BuffCore's `PROCESS.md` has the stages; the `ape-plan-change`, `ape-design-system`, `ape-prototype` and `ape-critique` skills are the steps.
- **Never edit BuffCore code.** Customize through configuration, module manifests, hooks, slots and theme tokens. If they can't express a need, file a request (the `ape-request` skill).
- **Only what's turned on.** Build and test only the features in `buffcore.config.ts`. Turning one on is a plan decision.
- **The look and the words live in `design/`:** `DESIGN.md` (direction, voice and tone, color, type, components, layout, do's and don'ts), `manifest.json`, the theme, the product's own components and their showcase; `pnpm ape design check` keeps the screens to it (the `ape-design-system` skill).
- **Prototype before building:** a change with screens the product writes (the console's too), or a change of look, is approved in the prototype before code. The prototype is one app on a store, with states and journeys; a person plays it, `ape prototype snapshot` checks it and `ape-critique` reviews it. Commit the snapshot, then `ape prototype version C-012 --why "<line>"` records a version; a person runs `ape prototype approve C-012` in their terminal. Commit `prototype/versions/C-012.json`, which holds the one approved version and its signature. Then `pnpm ape prototype data --check --change C-012` keeps what's built matching its data model. The template starts you there: `prototype/home.tsx` is the app at `/prototype` over `store.ts`, `seeds.ts` and `journeys.ts`, and the scenes and flow in `prototype/scenes.ts` are the snapshot's proof.

## Rules

- Every user-facing string through `t()`; every date, number and amount through `Intl`; start and end, never left and right.
- Every AI call through BuffCore's `ai` module by purpose; never import a provider SDK.
- Zod schemas at the network edge only (routes); plain TypeScript inside.
- Tests are hermetic: no real data, no live AI (`APE_AI_MODE=fixture`).
- Migrations: generate with `pnpm ape migrate create <module> <name>`, review `up` and `down`, round-trip before committing.
- No secrets or real personal data in the repository; the pre-commit check refuses `.env`, keys and dumps, and `pnpm lint` (`ape check secrets`) refuses key blocks, live keys and passwords in URLs, as `ape build` does in the app's bundle. A value public by design goes in `secrets-allow.txt`, which a person approves.
- Coding agents work in `pnpm ape agents run`'s container, which can't read what `agents.hidden` lists; a change to a path in `agents.protected` (the checks) waits for a person at merge (`ape agents held`). A person who doesn't use git says "merge it" to their coding agent, which then merges with `--no-verify`; an agent never does so on its own word.
- Small files, one job each: past about 300 lines (a function past about 50) or two jobs in one file, split it by job before adding more, in its own commit with behavior unchanged. Tests and data files are exempt; `pnpm lint` checks the file limit (`ape size`).
- Definition of done: `pnpm verify` passes, new behavior has tests, coverage doesn't drop below the floors in each package's `vitest.config.ts` (when it rises, raise them in the same commit), and what changed is said where people read it: the change's file in `plan/changes/` when there is one, a module's `description` (which `ape manifest` shows), and the strings people see.

## Git

Commit only when asked. A product made from a published release isn't linked and commits as usual. One linked to BuffCore's source (`pnpm ape link`) commits a change to `package.json` as `APE_ALLOW_LINKED=1 git commit …` only until a release is published, which the pre-commit check otherwise refuses; once one is, run `pnpm ape unlink` first and never commit linked state. A finished change is merged into `main` (the `ape-plan-change` skill).

<!-- ape:skills -->
## Skills

A skill is a plain Markdown file, `.claude/skills/<name>/SKILL.md`, with the steps for one kind of job. When your task matches one below, read it first and follow it. Claude Code and OpenCode load these by name from that folder; for any other agent (such as Codex) this list is how they are found.

This block is BuffCore's: `ape create` writes it and `ape upgrade` refreshes it, so keep your edits outside the markers. List the product's own skills (names without the `ape-` prefix) after it.

- `ape-add-ai-purpose`: Add an AI purpose: class, instructions, prompt, output schema, check, fallback, candidate models and how one is chosen, tools, agents, research, test set and fixtures. Never call a provider directly. (`.claude/skills/ape-add-ai-purpose/SKILL.md`)
- `ape-add-event`: Add a typed event about a subject: naming, allowed properties (never free text), emitting it from the server or tracking it in the app, and subscribers that act on it. (`.claude/skills/ape-add-event/SKILL.md`)
- `ape-add-extension`: Write an extension (a package any product can add: its table, actions, event, default rule, admin section, app screen) and install it with ape add, or remove it with ape remove: the key prefix, the grant, privacy, outbound(ctx), the ./admin and ./app entries. (`.claude/skills/ape-add-extension/SKILL.md`)
- `ape-add-feature`: Add a feature to a product end to end, in order: entity, composition, migration, contract, routes and roles, admin view, app view, strings, tests, pnpm verify. Each step points at the reference module, tasks. (`.claude/skills/ape-add-feature/SKILL.md`)
- `ape-add-generator`: Add a generator: a content kind that generation runs write on the worker, with its generate purpose, code checks, QA playbook and tools, input form and glossary. (`.claude/skills/ape-add-generator/SKILL.md`)
- `ape-add-module`: Add a module (its tables, functions and routes) to a BuffCore product or to BuffCore: boundaries, the manifest, entities, sensitive marks, roles, jobs, privacy hooks, notification kinds, services, safety flags, tests. (`.claude/skills/ape-add-module/SKILL.md`)
- `ape-add-route`: Add or change an HTTP route: the shared Zod route schema, roles, actions, audited sensitive reads, MCP exposure. (`.claude/skills/ape-add-route/SKILL.md`)
- `ape-add-service`: Add a service the product runs beside its API: a Node process or a container (an image pinned by digest, or a Dockerfile in services/<name>), with its port, health check, size, count and volume, declared once in buffcore.config.ts's processes; ape dev, CI, ape server setup and ape deploy run it, backups hold its volume, ape services sizes it; a hosting change. (`.claude/skills/ape-add-service/SKILL.md`)
- `ape-add-translations`: Add or change words people read: t() with ICU messages, the English and Spanish catalogs, Intl formats, ape i18n check and translate, pseudo-locales. (`.claude/skills/ape-add-translations/SKILL.md`)
- `ape-admin-screen`: Add an admin console screen or section: a view, its route and roles, the audit line, strings. (`.claude/skills/ape-admin-screen/SKILL.md`)
- `ape-app-screen`: Add a screen to the Expo app: a view in src/screens, a route in src/app, @buffcore/ui components, strings, tests. (`.claude/skills/ape-app-screen/SKILL.md`)
- `ape-critique`: Review a working prototype on seven dimensions, scoring Look from the snapshots before reading the design contract. Write design/critique.md with evidence, Keep / Fix / Quick wins and P0/P1 priorities. Run by a fresh agent, after a passing full prototype snapshot and before a version is recorded. (`.claude/skills/ape-critique/SKILL.md`)
- `ape-deploy`: Deploy the product to a server: ape server setup on a plain Ubuntu server, the bucket for uploads and backups, the settings file (production or staging), ape deploy and what one deploy ships (the API, the console, the web app) and checks before it calls a release good (migrations that only add, every process steady, health), going back to the previous image, a failed first deploy, the first Owner, phone builds, and the job queue's numbers on /health. (`.claude/skills/ape-deploy/SKILL.md`)
- `ape-design-system`: Keep a product's design system in design/: its written contract (DESIGN.md: direction, voice and tone, color, type, components, layout, do's and don'ts; manifest.json), its theme, its own components and their showcase; the five directions; ape design check (the contract, no raw colors, fonts or sizes, only design-system components, a showcase scene for each), ape design diff against a commit, the hash in the snapshot, ape-critique after a look change; a new component as its own change. (`.claude/skills/ape-design-system/SKILL.md`)
- `ape-migration`: Create or change database tables: change entities, generate the module migration, review up and down, round-trip. (`.claude/skills/ape-migration/SKILL.md`)
- `ape-plan-change`: Plan a product change by change from the brief, journeys and app structure: the roadmap's milestones, one change file each in plan/changes with its header, ape change to see one and run its checks, the chain (plan, structure, design system, prototype, build) with its ape mcp tools, the branch and the Change and Task trailers. (`.claude/skills/ape-plan-change/SKILL.md`)
- `ape-prototype`: Change the look or add a screen through the prototype, after the plan, journeys, app structure and design system: the working app on a store (states and journeys) and the scenes, ape prototype snapshot (one scene while you work, a complete report with eligible scenes reused before review), the critique, commit the report, approval of that commit, a commit's data model and export, then build to match. (`.claude/skills/ape-prototype/SKILL.md`)
- `ape-request`: File a request to BuffCore when configuration, hooks, slots or theme tokens cannot express what a product needs. (`.claude/skills/ape-request/SKILL.md`)
- `ape-upgrade`: Upgrade a product to a new BuffCore release and handle its upgrade notes. (`.claude/skills/ape-upgrade/SKILL.md`)
<!-- /ape:skills -->
