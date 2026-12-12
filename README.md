# Quick Quiz — the BFAST example project

A small quiz app built to demo every feature of [BFAST](https://bfast.hanhthong.me/), the VS Code extension
that keeps tickets as folders in the repo. Teachers sign in to write quizzes, make them public or
private (a private quiz's PIN is its password) and see who took them; players join without an account,
type a name and get their score at once. A question can be formatted (bold, italic, underline, text
size) and carry an image. The interface speaks English, Vietnamese and Japanese.

> **This repository is a demo.** Its main purpose is to show BFAST's features at work, not to run a quiz
> service: the app is complete enough to be real, but it is not built or hardened for production use.

| Part | What it is |
| --- | --- |
| `services/api` | NestJS 12 (Express) + TypeORM 1 + Postgres, the 16 endpoints in [docs/api.md](docs/api.md) |
| `services/web` | React 19, Vite 8, Redux Toolkit, i18next |
| `e2e/` | Playwright journeys, one test per test case, with video and trace as evidence; page objects in `e2e/pages/` (see [e2e/README.md](e2e/README.md)) |
| `.tracker/` | 150 BFAST tickets: 5 epics, 17 stories, 47 acceptance criteria, 81 test cases |
| `.bfast/` | BFAST's agents, skills and Implement prompt templates |
| `.vscode/bfast.json` | BFAST's settings: environments, tests, scan, MCP server |

Two branches: `main` (tag `demo-start`) has everything; `demo/blank` (tag `demo-blank-start`) has the
code only, for the first scene of the demo. [DEMO.md](DEMO.md) is the demo script.

## Running the app and the tests by hand

```bash
pnpm install
pnpm --dir e2e exec playwright install --with-deps chromium

WEB_PORT=20001 DB_PORT=20003 \
  docker compose -p quiz -f docker-compose.yml -f docker-compose.dev.yml up -d --build --wait
# Web: http://localhost:20001 — sample teacher teacher@example.com / password123,
# private quiz PIN 482913
WEB_PORT=20001 DB_PORT=20003 pnpm --dir services/api e2e   # 50 API end-to-end tests
WEB_PORT=20001 pnpm --dir e2e exec playwright test         # 31 Playwright tests
pnpm test                                                  # unit tests of api and web
docker compose -p quiz down --volumes
```

Every test passes. nginx (the `web` service) is the stack's only way in: it serves the built web and
forwards `/api` to the API, which publishes no port of its own, so the API tests go through it too.
The dev override changes only two things: the API reloads when its source changes, and the database is
published on `DB_PORT` (this machine only) for the tests and migrations. The web is always the nginx
build, so after a change to `services/web` rebuild it:
`docker compose -p quiz -f docker-compose.yml -f docker-compose.dev.yml up -d --build --wait web`
(in BFAST, Stop and Start the environment: Start runs `up --build`).

## Running it in production

`docker-compose.yml` alone is the production stack: the API and nginx from their production images,
restarted when they stop, only nginx published. Give it real secrets:

```bash
JWT_SECRET=$(openssl rand -hex 32) POSTGRES_PASSWORD=$(openssl rand -hex 16) WEB_PORT=80 \
  docker compose -p quiz -f docker-compose.yml up -d --build --wait
```

`JWT_SECRET` (at least 32 characters) signs sessions; without one the API makes a random secret at each
start, so a restart signs everyone out. `POSTGRES_PASSWORD` is read when the database volume is first
created. The sample teacher and quizzes above are seeded only when `SEED_DEMO=1`, which the dev override
sets: their password and PIN are in this README, so a production database starts empty.

Every Playwright test leaves a video, with the test's title in its top-left corner. By default the
suite runs at full speed. To record videos a person can follow — for a demo, or evidence someone will
watch on BFAST's Tests tab — turn on slow mode with `E2E_SLOW=1`: every browser action waits 700 ms,
the element it acts on is highlighted with a pointer, and the last screen stays for 2 seconds. The 31
tests then take about 7 minutes instead of about one.

```bash
E2E_SLOW=1 WEB_PORT=20001 pnpm --dir e2e exec playwright test
```

For BFAST's own runs, put the flag in front of the command in the settings form's **Tests** tab
(`tests.command` in `.vscode/bfast.json`):
`E2E_SLOW=1 pnpm --dir e2e exec playwright test --grep "{{id}} "`. Take it out again for fast runs.

## The API's code

`services/api/src` follows NestJS's layout: one Nest module per part of the contract under `modules/`, and
inside each module one folder per endpoint, holding everything that request needs.

```
main.ts, app.ts, app.module.ts   start-up: migrate, seed, build the Nest app, listen
config/                          environment: port, database URL, JWT secret
database/                        the DataSource, the migration and the demo seed
common/                          only what belongs to no module: { code } errors, JSON body, request log,
                                 paging, the failure-limit counter, the name rule
modules/
  auth/        register/, sign-in/; session/ (guards, @CurrentUser, session tokens), crypto/ (passwords)
  quizzes/     list-public-quizzes/, list-my-quizzes/, create-quiz/, get-quiz/, update-quiz/, delete-quiz/,
               change-pin/, join-by-pin/; domain/ (the quiz model, rich text, input rules, PIN, join tokens)
  attempts/    start-attempt/, submit-attempt/ (scoring.ts decides right or wrong), list-takers/
  images/      upload-image/ (which files are accepted), get-image/
  health/      GET /health for compose
```

Each module owns its tables (`<module>/entities/`). An endpoint folder is a `<name>.controller.ts` that only
maps the route (guards, params, headers) and a `<name>.handler.ts` that does the work: checks the request,
reads and writes the database, shapes the answer. Rules only one endpoint uses sit beside it with their
`*.test.ts` (`pnpm --dir services/api test`). An endpoint never imports another endpoint, and `common/`
never imports a module. A module reaches another only through what that module exports: attempts imports
`QuizzesModule` for `QuizAccess`, quizzes imports `ImagesModule` for `ImageOwnership`; every module uses
auth's session guards. To add an endpoint, add a folder to its module and register it there.

## The web's code

`services/web/src` is cut the same way, one folder per feature, each owning everything it needs:

```
main.tsx, App.tsx   start-up and the screen switch
app/                the composition root: store, base API (session token, 401), session, screens, i18n
features/
  home/ auth/ play/ result/ my-quizzes/ quiz-editor/ takers/
                    each: <feature>-screen.tsx, <feature>-api.ts (its RTK Query endpoints),
                    <feature>-types.ts, its rules and state, <feature>.css, and the tests
shared/
  ui/               header, pager, popup, icons, language picker, field errors, each with its CSS
  rich-text/        the formatted-text model, editor and renderer
  types.ts          the few types several features share (Topic, RichText, Session…)
index.css           design tokens, base styles and the generic controls (.button, .field, .card…)
```

A feature never imports another's screens, state or endpoints. It reads another's types only where it shows
that feature's data (the result shows what play submitted).

## The API's documentation

The running API serves Swagger UI at `http://localhost:<WEB_PORT>/api/docs` and the OpenAPI JSON at
`/api/docs-json`: every endpoint with its body, answers and error codes. To try the routes behind a session,
open **Authorize** and sign in with an account's email and password (it calls `POST /auth/token`, OAuth2's
password grant), or run `POST /auth/login` or `/auth/register` with **Try it out**: either way the page sends
the session token from then on, across reloads, until **Authorize → Logout**. Running `POST /quizzes/join`
authorizes the join token the same way. Request and answer shapes are DTO classes beside the endpoint that uses them (`<endpoint>.dto.ts`, or the module's
`dto/` when several share one); handlers return those types, so a shape that drifts from its description
fails `typecheck`. `docs/api.md` stays the contract the description is written from.

## The database and its migrations

The API reaches Postgres through TypeORM. Each table has an entity in its module's `entities/`
(`services/api/src/modules/<module>/entities/`), and `services/api/src/database/migrations/` holds the schema's history as TypeORM migrations. The API runs
the pending ones each time it starts, so a fresh stack builds its own schema, then seeds it.

To change the schema, edit the entity, then generate the migration against a running stack's database
(port `DB_PORT`) and read what it wrote:

```bash
cd services/api
export DATABASE_URL=postgres://quiz:quiz@localhost:20003/quiz
pnpm migration:generate src/database/migrations/AddQuizTags   # the SQL from the entity change
pnpm migration:run                                            # or restart the API
pnpm migration:check                                          # fails while an entity and the schema differ
pnpm migration:show                                           # which migrations ran
pnpm migration:revert                                         # undo the last one
```

`migration:create` makes an empty one, for a data change. `synchronize` stays off: only a migration changes
the schema.

## Reviewing the UI

`WEB_PORT=20001 pnpm --dir e2e ui-tour` screenshots every screen at desktop and phone
width into `e2e/ui-tour/`, under nginx's Content-Security-Policy: anything a screen needs that the policy
forbids fails the tour (the Playwright suite bypasses the policy, since the test title it draws on each video
is an inline style). The Claude Code agent [`ui-reviewer`](.claude/agents/ui-reviewer.md) reads
those screenshots after a change to the web and fixes what drifts from the stylesheet's tokens: one
corner radius per kind of element, one control height, colours only from the palette. BFAST's
Implement prompt asks for it whenever a change is visible in the web.

## License

Apache License 2.0: see [LICENSE](LICENSE).
