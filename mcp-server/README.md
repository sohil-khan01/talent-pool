# TPMS MCP server

Lets an AI assistant (Kiro, Claude Desktop, Cursor ...) work with the Talent Pool website **without opening it**:
find candidates, read job descriptions, run AI matching, follow hiring pipelines and online tests, and (when allowed)
create jobs, move candidates, schedule tests and send emails.

It does not touch the database. It signs in to the website's own API with a normal login, so every rule of the
website (permissions, validation, 1 mark per question ...) applies.

```
AI client  --MCP-->  mcp-server  --HTTPS + login-->  website backend (local or production)  -->  database
```

## Set up (5 minutes)

```bash
cd mcp-server
npm install
```

Two settings files hold the logins (both are git-ignored, never commit them):

| File | Website it uses | Default mode |
|---|---|---|
| `.env.local` | `VITE_API_BASE_URL` from `frontend/.env` (now `http://localhost:2000/api`) | read + write |
| `.env.production` | `VITE_API_BASE_URL` from `frontend/.env.production` (now `https://tpms.8bit.co.in/api`) | **read-only** |

The backend address is **not** typed twice: the MCP server reuses the website's own `VITE_API_BASE_URL`
(`TPMS_API_URL` only exists to point somewhere else; it wins when set). Order: `TPMS_API_URL` ->
`VITE_API_BASE_URL` in the environment -> `frontend/.env` or `frontend/.env.production` -> built-in default.
`--check` prints which one was used.

Fill in `TPMS_USERNAME` and `TPMS_PASSWORD` in `.env.production` with a login that exists on the production site.
A dedicated member just for the MCP server is best, so its actions are easy to spot.

Check that a login works:

```bash
TPMS_ENV=local       node src/index.js --check     # PowerShell: $env:TPMS_ENV='local'; node src/index.js --check
TPMS_ENV=production  node src/index.js --check
```

## Connect it to Kiro (already done for this workspace)

`.kiro/settings/mcp.json` has two servers, **tpms-local** and **tpms-production**. Switch each on or off with
the `disabled` flag. For another client use the same command:

```json
{ "mcpServers": { "tpms-local": { "command": "node", "args": ["C:/path/to/mcp-server/src/index.js"], "env": { "TPMS_ENV": "local" } } } }
```

Then just ask, for example: *"Find React developers with 3 years in Jaipur"*, *"Which candidates fit the Java Developer job best and why?"*,
*"How is the pipeline for the MERN job doing?"*, *"Schedule an online test for Asha on 2026-12-20 with the Java category"*.

## Use it from the terminal

You do not need an AI client for this. The same data is available as a command (run inside `mcp-server`):

```bash
node src/cli.js search "java developer with 2 years"     # AI search in plain language
node src/cli.js candidates asha                          # list / find by name, email or skill
node src/cli.js candidate <id>                           # one full profile
node src/cli.js jobs                                     # saved job descriptions (with ids)
node src/cli.js match <jobId>                            # best candidates for a job
node src/cli.js stats                                    # dashboard numbers
node src/cli.js today                                    # aaj kitne candidate aaye aur unka result kya raha
node src/cli.js report yesterday                         # also: week, month, last-week, last-month, 7days, 2026-12-10
node src/cli.js ask "pichle 3 din me kitne candidate aaye aur kitne pass hue"   # ask in your own words
node src/cli.js tools                                    # every tool and what it does
node src/cli.js call get_pipeline_health jobId=<jobId>   # run ANY tool: key=value pairs
node src/cli.js call send_test_link scheduleId=<id>      # (needs a read+write environment)
```

* `--json` prints raw JSON instead of a table (handy for scripts: `node src/cli.js search "react" --json`).
* Lists use commas: `call compare_candidates candidateIds=<id1>,<id2> jobId=<jobId>`.
* Production: `$env:TPMS_ENV='production'` in PowerShell, or `TPMS_ENV=production` in bash, before the command.
* The read-only rule applies here too, so production cannot be changed from the terminal unless you allow it.
* Optional short command: run `npm link` once inside `mcp-server`, then use `tpms search "java developer"` from any folder.
## What the assistant can do

**Read (always available):** `get_dashboard_stats`, `get_activity_report` (who came in and how they did, for any period), `list_candidates`, `get_candidate`, `search_candidates_ai`,
`explain_candidate_match`, `compare_candidates`, `tailor_resume` (nothing is saved), `list_job_descriptions`,
`analyze_job_description`, `match_candidates_to_job`, `get_pipeline`, `get_pipeline_health`,
`pipeline_candidate_insight`, `list_test_categories`, `list_test_schedules`, `list_test_results`,
`get_test_result_details`, `draft_email` (nothing is sent).

**Change data (hidden when `TPMS_READ_ONLY=true`):** `create_job_description`, `add_candidate`,
`add_candidates_to_pipeline`, `move_candidate_stage`, `schedule_online_test`, `send_test_link` (real email),
`send_email_to_candidates` (real emails).

There are **no delete tools** and no member or password tools, on purpose.

## Local and production

* `TPMS_ENV=local` or `production` picks the settings file. Run both at the same time if you like.
* Production is read-only unless you set `TPMS_READ_ONLY=false` in `.env.production`.
* The AI tools (`search_candidates_ai`, `explain_candidate_match` ...) need the backend that has the `/api/ai` routes.
  Deploy the current backend to production before using them there; the other tools work with older backends.

## Use it from another computer or a server (HTTP mode)

```bash
# 1. make a long secret
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
# 2. put it in .env.production as MCP_AUTH_TOKEN=...  (and MCP_HOST=0.0.0.0 to listen beyond this machine)
TPMS_ENV=production node src/index.js --http          # serves  POST /mcp  and  GET /health
```

Clients then connect to `https://your-host/mcp` and send `Authorization: Bearer <MCP_AUTH_TOKEN>`.
Put it behind HTTPS (nginx or Caddy) and keep it running with pm2 or a systemd service. The server refuses to start
in HTTP mode without a token of at least 24 characters.

## Safety notes

* Anyone who can run the MCP server or knows `MCP_AUTH_TOKEN` can do whatever its website login can. Use a login with
  only the access you want the assistant to have.
* Resumes and candidate details go to whichever AI model your MCP client uses. Keep production read-only unless you need more.
* Email tools send real emails. The server tells the assistant to confirm with you first.

## Troubleshooting

| Message | Meaning |
|---|---|
| `Cannot reach the website API at ...` | Backend not running, or `TPMS_API_URL` is wrong. |
| `The website rejected TPMS_USERNAME / TPMS_PASSWORD` | Wrong login for that environment. |
| `Route not found: POST /api/ai/...` | That backend is older and has no AI routes yet. Deploy the current one. |
| Server shows no tools in the client | Run `node src/index.js --check` and read the message. In stdio mode all logs go to stderr. |

Run the tests with `npm test` (they use a fake website API, no database needed).


