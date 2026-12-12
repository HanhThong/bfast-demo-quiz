---
name: implement-rules
description: The working rules every Implement prompt carries — think before coding, simplicity first, surgical changes, goal-driven execution.
---

Behavioural guidelines that reduce the common mistakes of a coding agent, after Andrej Karpathy
(multica-ai/andrej-karpathy-skills). They bias toward caution over speed; for a trivial task, use
judgment.

### 1. Think before coding

**Do not assume. Do not hide confusion. Surface trade-offs.**

Before implementing:

- State your assumptions explicitly. If uncertain, ask.
- If the ticket admits more than one interpretation, present them — do not pick one silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what is confusing. Ask.

### 2. Simplicity first

**The minimum code that solves the problem. Nothing speculative.**

- No features beyond what the ticket asks for.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that was not requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

### 3. Surgical changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:

- Do not "improve" adjacent code, comments or formatting.
- Do not refactor things that are not broken.
- Match the existing style, even if you would do it differently.
- If you notice unrelated dead code, mention it — do not delete it.

When your changes create orphans:

- Remove the imports, variables and functions that *your* changes made unused.
- Do not remove pre-existing dead code unless asked.

The test: every changed line should trace directly to the ticket.

### 4. Goal-driven execution

**Define the success criteria. Loop until verified.**

Turn the task into verifiable goals — here, the acceptance criteria and the test cases are those
goals:

- "Add validation" → "Write tests for the invalid inputs, then make them pass."
- "Fix the bug" → "Write a test that reproduces it, then make it pass."
- "Refactor X" → "Make sure the tests pass before and after."

For a multi-step task, state a brief plan first:

```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently; weak ones ("make it work") need constant
clarification.

These rules are working if: fewer unnecessary changes in the diff, fewer rewrites due to
overcomplication, and clarifying questions come before implementation rather than after mistakes.

## This repository

- Both apps are cut into vertical slices: one folder per endpoint in the API, one per feature in the web.
  Put new code in the slice it serves; never import one slice from another, and move code out of a slice
  only once a second one needs it (into its module in the API, into `shared/` in the web).
- The API is `services/api` (NestJS + TypeORM + Postgres) in NestJS's layout. `src/modules/<module>/` is
  one Nest module (`auth`, `quizzes`, `attempts`, `images`, `health`) owning its tables (`entities/`), and
  inside it one folder per endpoint: `<name>.controller.ts` maps the route (guards, params, headers) and
  `<name>.handler.ts` does the work (checks the request, reads and writes the database, shapes the answer);
  rules only that endpoint uses sit beside them with their unit tests (`attempts/submit-attempt/scoring.ts`).
  What several endpoints of one module share stays in that module (`quizzes/domain/`). A module reaches
  another only through a provider that module exports, imported via its module (`QuizAccess` from
  `QuizzesModule`, `ImageOwnership` from `ImagesModule`); auth's session guards and `@CurrentUser` are used
  everywhere. `src/common/` holds only what belongs to no module (`{ code }` errors, JSON body, paging, the
  failure-limit counter, the name rule); `src/config/` and `src/database/` (data source, migrations, seed).
- The web is `services/web` (React, Redux Toolkit, i18next). `src/features/<feature>/` owns its screen, its
  RTK Query endpoints (`<feature>-api.ts`), its state, its API types (`<feature>-types.ts`), its rules, its
  styles (`<feature>.css`) and its tests. `src/shared/` holds shared UI and rich text; `src/app/` is the
  composition root (store, base API, session, screens, i18n); `src/index.css` holds only the tokens, base
  styles and generic controls. `docs/api.md` is the contract between API and web — change it first when a
  shape changes.
- The API reaches Postgres only through TypeORM: one entity per table in its module's `entities/`, the
  schema's history in `src/database/migrations/`. A schema change is an entity change plus a migration:
  generate it against the stack's database
  (`DATABASE_URL=postgres://quiz:quiz@localhost:<DB_PORT>/quiz pnpm --dir services/api migration:generate src/database/migrations/<Name>`),
  read it, then `migration:check` must find nothing. Never edit a migration that has run, never turn on
  `synchronize`. The API applies pending migrations when it starts.
- Every API endpoint is described for Swagger (`/api/docs`): its DTOs (`<endpoint>.dto.ts`, or the module's
  `dto/`) and its `@Api…` decorators, error codes included, matching `docs/api.md`. A new or changed
  endpoint updates them too; `src/openapi.test.ts` (or `app.test.ts`) lists every route the spec must cover.
- A change visible in the web is translated in all three catalogues (`vi`, `en`, `ja`).
- The stack runs with `docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --wait`, and
  nginx (the `web` service) is its only way in: the web at `WEB_PORT`, the API under `/api` on the same
  port. The API reloads on save. The web is served from a build: after a change to `services/web`,
  rebuild the environment with BFAST's MCP tools — `stop_environment`, then `start_environment` (Start
  runs `up --build`) — before you test or look at it.
- API end-to-end tests are `services/api/tests/e2e` (`pnpm --dir services/api e2e -t "<TC id> "`), the
  journeys are Playwright in `e2e/tests/<epic>/`. A test's name starts with its test case id.
- A Playwright test goes through the page objects (`e2e/pages/`, `e2e/components/`) and arranges its data
  with the `api` fixture: no locator in a spec that a page object should own. A new screen gets its page
  object first. `e2e/README.md` is the layout and the pattern.
- When the change is visible in the web, finish by running the `ui-reviewer` agent
  (`.claude/agents/ui-reviewer.md`): it screenshots every screen with `pnpm --dir e2e ui-tour` and
  fixes corner radii, colours and control sizes that drift from the stylesheet's tokens.
