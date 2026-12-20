# Demoing BFAST with Quick Quiz

Seven scenes, about 31 minutes, covering every feature BFAST has today. Scene 1 runs on the branch
`demo/blank` (code only); the others run on `main` (settings and 139 tickets already there). The session
follows one idea from start to finish: the Leaderboard epic written in scene 2 becomes tickets, then a
working feature in scene 5, built by Claude Code from the prompt Implement hands it.

## Preparing the machine

- Docker, git, Node 24+, pnpm 12, and VS Code with the BFAST and Claude Code extensions.
- The `claude` CLI, signed in (the AI assistant and Generate use it).
- Linux: `sudo sysctl -w vm.max_map_count=262144` (SonarQube needs it).
- Once, after cloning:

```bash
pnpm install
pnpm --dir e2e exec playwright install --with-deps chromium
docker compose -f docker-compose.yml -f docker-compose.dev.yml build
```

## 15 minutes before the session

1. `scripts/demo-reset.sh` puts the repo back where the session starts: branch `demo/blank` checked
   out, `main` at the tag `demo-start`, no environment left.
2. Open the repo in VS Code. On `main` (`git checkout main`, then back to `demo/blank`), **Code
   Quality** → **Deploy/Start** SonarQube and wait until it is ready, about 4 minutes the first time.
   The reset leaves SonarQube alone.
3. Keep a finished Generate tab open, in case the network is slow in scene 2.

## Scene 1 — Getting started (3 minutes)

1. The repo is on `demo/blank`: the BFAST sidebar shows only the **Init settings** button.
2. Press it, walk through the 8 tabs of the settings form, **Save**.
3. Point at `.bfast/agents/`, just seeded: 5 roles, each with a folder of skills.
4. In a terminal: `git add .vscode && git commit -qm "Init BFAST" && git checkout main`. The ticket
   tree appears.

> Line to say: "A ticket is just a folder in the repo: switch branches and the tree follows, no
> server involved."

## Scene 2 — From an idea to a ticket tree (5 minutes)

1. **New Epic** "Leaderboard", write a two-sentence description, Save.
2. Right-click the epic → **Generate stories**, agent Product Owner, Start.
3. When the list arrives: untick one title, type the follow-up "Add a separate leaderboard for
   private quizzes" and send it. When the new list is back, **Create**: 3 lanes write at once
   (`ai.concurrency: 3`).
4. Right-click AC-3.2.3 → **Generate test cases**: refused, because this criterion is still prose,
   with no Given/When/Then.

## Scene 3 — The board (5 minutes)

1. Open AC-3.2.3, **AI Assistant**, pick the agent **Security Reviewer**, Generate.
2. Diff review: **Rewrite** once with "Lock PIN entry for 1 minute after 5 wrong PINs", then
   **Approve**, **Save**. Generate test cases again: this time it works.
3. EP-2 → tab **ERD-1**; ST-3.2 → tab **SEQ-1** (the PIN flow); EP-3 → **+** → **Deployment
   Diagram**, let the AI draw it, then refine it with *continue session*.
4. EP-3's History, ST-3.2's Linked tickets, the model picker, the filter "PIN", the button that hides
   test cases.
5. The sidebar's "…" menu → **Shorten Long Ticket Folder Names** (ST-2.4). Right-click ST-2.3 →
   **Change Type to Epic**.

## Scene 4 — An environment of its own (4 minutes)

1. Environments section → **New Master environment** → Start.
2. Right-click ST-3.1 → **Create Environment** → Start: worktree `story/ST-3.1`, ports of its own.
3. Click the `WEB_PORT` row: Simple Browser opens the home page with 3 public quizzes. Type the PIN
   `482913`, the name "Sam", answer a few questions. Switch the interface to Vietnamese, then Japanese.
4. Look at the `api` container's logs. Right-click the environment → **Open in New Window**: ST-3.1's
   board opens by itself.

## Scene 5 — Tests and evidence (7 minutes)

Work in the **main workspace**, not in the worktree window: tests take the master environment's ports.

1. Right-click ST-3.1 → **Run Tests**. Every test passes. TC-3.1.2.1, which had never run, moves from
   `todo` to `done`, and its History names the run that proved it.
2. Tests tab, **Project**: play a Playwright test's video, then **Open test case** for its steps and the
   page at each one. **API**: the story's API tests and their output.
   Still on **API**, **Run all** beside **Unit**: 115 tests by folder, the coverage, the run history.
3. Right-click the first story of the Leaderboard epic from scene 2 → **Implement**: Claude Code opens
   with the prompt filled in; press Enter. It builds the leaderboard in the API and the web; the
   API reloads by itself, and Claude Code restarts the master environment through BFAST's MCP server
   so nginx serves the new web build.
4. Click the master environment's `WEB_PORT` row and play a quiz: the leaderboard is there. Run Tests
   on EP-3: everything that passed still passes.

## Scene 6 — Code quality (3 minutes)

1. Right-click the ST-3.1 environment → **Run Scan**.
2. Results: the quality gate, then the issues and security hotspots by severity, each opening at its
   line. Nothing was planted in the code: what the scan reports is what it really found.
3. ST-3.1's History has a `scanned` entry; its status did not change.

## Scene 7 — Committing, and an agent from outside (4 minutes)

1. Point at the `M` / `U` / `•` marks in the sidebar. Right-click EP-3 → **Commit Ticket**, include
   the child tickets.
2. In Claude Code (BFAST's MCP server is on, `.mcp.json` is in the repo): "Summarise the status of
   EP-3's stories", "Run the tests of EP-2", "Draw a sequence diagram for ST-3.3.1". The ticket tree
   updates by itself.

## When something goes wrong

| What happened | What to do |
| --- | --- |
| Claude Code is too slow in scene 5 | Go on with scene 6 while it works; show the leaderboard at the start of scene 7 |
| Claude Code's leaderboard does not work | Show its diff and the failing step, and say so: the point of the scene is the handoff |
| Generate is slow because of the network | Use the Generate tab you kept open |
| Tests hit the wrong stack | Run tests in the main workspace, not in the worktree window |
| A port is taken | BFAST allocates another one; if it still fails, delete old environments in the Environments section |
| SonarQube is not ready | Code Quality → Deploy/Start, wait until the server row says running |
| You want to start over | `scripts/demo-reset.sh` (add `--main` to rehearse from scene 2) |
