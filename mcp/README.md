# talentpool-ai-mcp (Phase 1: local development)

A read-only [Model Context Protocol](https://modelcontextprotocol.io) server for TalentPool AI (TPMS). It answers natural-language questions in ChatGPT, the MCP Inspector, or any MCP client, using live data from the TPMS MongoDB database.

| | |
|---|---|
| Name / version | `talentpool-ai-mcp` / `1.0.0` |
| Transport | Streamable HTTP, stateless, JSON responses |
| MCP endpoint | `http://127.0.0.1:8787/mcp` (POST only) |
| Health | `http://127.0.0.1:8787/health` |
| Tools | 81, all `readOnlyHint: true`, `destructiveHint: false` |
| Data access | The backend's own Mongoose models (`backend/src/models`), with every write method disabled |

This server runs independently of the React frontend (5173) and the Express backend (2000). It does not change either of them.

## How it fits the existing project

* **Schemas are not duplicated.** `src/models.js` imports the backend models. Enumerations such as pipeline stages, test statuses and candidate status are read from those schemas at runtime.
* **Business logic is reused.** JD match scores come from the backend's `candidateMatchService.analyzeMatch`, the same rules the website's Analysis tab uses.
* **Direct database access, not the backend HTTP API.** The backend authorizes with a website JWT, and its stats endpoint returns a hard-coded `activePositions: 5`. Reading through the models gives real numbers without holding a website admin session. `BACKEND_BASE_URL` is reserved for later use.
* **Dependency.** The models import `mongoose` from `backend/node_modules`, so run `npm ci` in `backend/` first.

## Install and configure (Windows PowerShell)

```powershell
cd C:\Users\DELL\Desktop\talent-pool\backend
npm ci                       # the backend models and mongoose live here
cd ..\mcp
npm ci
Copy-Item .env.example .env  # only if .env does not exist yet
# generate a dev token and paste it into MCP_DEV_TOKEN
node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
```

Key settings in `mcp/.env` (all of them are validated at startup; invalid values stop the server):

| Variable | Meaning |
|---|---|
| `MONGODB_URI` | Development database. Never production in Phase 1. Prefer a database user with only the `read` role. |
| `MCP_DEV_TOKEN` | Bearer token for local clients, at least 32 random characters. It is accepted **only for direct local requests**: a loopback `Host`, a loopback socket and no forwarding headers (`X-Forwarded-*`, `Forwarded`, `CF-Connecting-IP`, ...). Through ngrok, Cloudflare or any proxy it is rejected (401, audit event `dev_token_rejected_remote`). A website login JWT is refused here. |
| `MCP_DEV_ROLE` | Role the dev token acts as. Default `RECRUITER`, never ADMIN unless you set it. |
| `MCP_READ_ONLY` | Must be `true`. `false` is refused. |
| `MCP_ALLOWED_HOSTS` | Exact hostnames checked by the MCP SDK's `hostHeaderValidation` (DNS-rebinding protection). Write them without port, scheme or wildcard, for example `localhost,127.0.0.1,outer-graceful-overhead.ngrok-free.dev`; any port is accepted. Wildcards and malformed entries stop the server at startup. Add the new hostname whenever the tunnel URL changes, then restart. |
| `MCP_PUBLIC_URL` | `https://<tunnel host>/mcp`. Its host must also be in `MCP_ALLOWED_HOSTS`. Used in OAuth discovery (`/.well-known/oauth-protected-resource`, which answers 404 until OAuth is configured). |
| `MCP_ALLOWED_ORIGINS` | Accepted browser `Origin` values. Leave it empty to reject any request carrying an Origin, or add `http://localhost:6274` for the Inspector UI. |
| `MCP_ALLOW_ANONYMOUS_SYNTHETIC` | `true` allows unauthenticated calls and switches the server to the synthetic database. Use it for ChatGPT demos only. |
| `MCP_OAUTH_ISSUER`, `MCP_OAUTH_AUDIENCE`, `MCP_OAUTH_JWKS_URI`, `MCP_OAUTH_ROLE_CLAIM`, `MCP_OAUTH_REQUIRED_SCOPE` | OAuth 2.1 resource-server mode (see the ChatGPT section). |
| `BUSINESS_TIMEZONE` | Day, week and month boundaries for reports. Default `Asia/Kolkata`, matching the app's settings default. |

The server also refuses to start when `NODE_ENV=production` or when `MCP_HOST` is not a loopback address.

## Run

```powershell
# terminal 1: existing backend (only needed for the website itself, not for MCP)
cd C:\Users\DELL\Desktop\talent-pool\backend; node server.js
# terminal 2: MCP server
cd C:\Users\DELL\Desktop\talent-pool\mcp; npm start      # or: npm run dev (restarts on change)
Invoke-RestMethod http://127.0.0.1:8787/health
```

Ctrl+C shuts the server down gracefully: it stops accepting connections and closes MongoDB.

## MCP Inspector

```powershell
cd C:\Users\DELL\Desktop\talent-pool\mcp
npm run inspector            # = npx @modelcontextprotocol/inspector, opens http://localhost:6274
```

In the Inspector UI:
1. Set **Transport Type** to `Streamable HTTP` and **URL** to `http://127.0.0.1:8787/mcp`.
2. Under **Authentication**, set header `Authorization` to `Bearer <MCP_DEV_TOKEN>`.
3. If the browser connects directly instead of through the Inspector proxy, add `http://localhost:6274` to `MCP_ALLOWED_ORIGINS`.
4. Click **Connect**, then **Tools â†’ List Tools**, choose a tool, fill in the arguments and click **Run Tool**.

The Inspector CLI works without a browser:

```powershell
$t = (Select-String .env -Pattern '^MCP_DEV_TOKEN=').Line.Split('=',2)[1]
npx @modelcontextprotocol/inspector --cli http://127.0.0.1:8787/mcp --transport http --header "Authorization: Bearer $t" --method tools/list
npx @modelcontextprotocol/inspector --cli http://127.0.0.1:8787/mcp --transport http --header "Authorization: Bearer $t" --method tools/call --tool-name get_dashboard_summary
```

Checks worth running by hand: a wrong token (expect 401), `get_candidate_details` with `candidateId: "123"` (validation error), an unknown 24-hex id (`NOT_FOUND`), `search_candidates` with `q: ".*"` (no results), and `get_active_tests`, which must not contain questions or answers.

## Developer console in the website (`/mcp-dev`)

The development build of the website has an **MCP Console** page. It shows:
* the MCP server, backend and database status
* the MCP URL and the number of registered tools
* a filterable tool list, each tool's arguments, and a JSON editor for the input
* a Run button, the structured response, and the tool and round-trip times

Calls go through the backend proxy `backend/src/routes/mcpDevRoutes.js`. The MCP token stays in `backend/.env` and never reaches the browser.

* **Admin only.** The proxy allows only website `ADMIN` accounts. Other roles get 403, and the menu item and route appear only for ADMIN.
* **Off unless enabled.** The proxy answers 404 unless `MCP_DEV_PROXY_ENABLED=true`, and it always answers 404 when `NODE_ENV=production`.
* **Development builds only.** The page exists only in `npm run dev`. `npm run build` leaves it out (checked: the build output contains no reference to it).
* **Loopback only.** The proxy accepts only a loopback MCP URL, limits calls to 60 per minute, and returns only sanitized error messages.

To enable it, add these lines to `backend/.env` and restart the backend:

```env
MCP_DEV_PROXY_ENABLED=true
MCP_DEV_PROXY_URL=http://127.0.0.1:8787/mcp
MCP_DEV_PROXY_TOKEN=<the MCP_DEV_TOKEN value from mcp/.env>
```

Then start the MCP server (`npm start` in `mcp/`), sign in to the website as an ADMIN, and open **MCP Console** in the sidebar, or go to `http://localhost:5173/mcp-dev`. Tool calls run with the dev token's role (`MCP_DEV_ROLE`).

## Tests

```powershell
npm test
```

Tests never use the database named in `MONGODB_URI`. They switch to `tpms_mcp_synthetic` on the same cluster (or `MCP_SYNTHETIC_MONGODB_URI`), reseed it with fictional records on every run, and check the database name before connecting. Seed or remove that data by hand with `npm run seed:synthetic` and `npm run drop:synthetic`. The seeder refuses every other database name.

Coverage includes:
* initialization, tool discovery and the health check
* authentication, host and origin checks, and per-role authorization in every tool
* the candidate, resume, JD-matching, online-test, pipeline, talent, team, messaging and report tools
* pagination, invalid input, invalid ObjectIds, and NoSQL and regex injection
* prompt-injection flagging
* a sensitive-data sweep over all 81 tools (emails, phones, file paths, question text, answer keys, password hashes, tokens, connection strings)
* the read-only lock on every model, database connection failure, and anonymous-mode isolation

## Tools

| Permission | Tools |
|---|---|
| dashboard:read | get_dashboard_summary, get_total_candidates, get_new_candidates, get_open_positions, get_recruitment_statistics, get_pipeline_health |
| candidates:read | get_candidates, get_candidate_details, search_candidates, get_candidates_by_skill, get_candidates_by_experience, get_candidates_by_education, get_candidates_by_job_role, get_recent_candidates, get_candidates_by_status, get_candidate_count |
| resumes:read | get_uploaded_resumes, get_resume_details, get_resume_summary, get_resume_skills, get_resume_experience, get_resume_education, get_resume_upload_statistics, get_resume_parsing_status, get_customized_resume_details |
| jd:read | get_job_descriptions, get_job_description_details, get_open_job_positions, get_jd_match_results, get_candidate_skill_comparison, get_candidate_skill_gaps, get_job_matching_statistics |
| tests:read | get_online_tests, get_test_details, get_scheduled_tests, get_active_tests, get_completed_tests, get_pending_tests, get_test_participants, get_test_attempts, get_candidate_test_results, get_test_result_summary, get_test_statistics, get_average_test_score, get_test_completion_rate, get_test_performance_report, get_question_wise_statistics |
| pipeline:read | get_hiring_pipeline, get_pipeline_summary, get_pipeline_stages, get_candidates_by_stage, get_candidate_hiring_status, get_interview_schedule, get_pending_interviews, get_hiring_statistics, get_pipeline_conversion_report |
| talent:read | search_talent_pool, get_available_skills, get_skill_distribution, get_candidates_by_technology, get_experience_distribution, get_talent_pool_statistics |
| members:read | get_team_members, get_member_details, get_active_members, get_member_roles, get_team_activity_summary, get_team_members_count |
| messaging:read | get_messaging_summary, get_candidate_communication_status, get_pending_communications, get_message_delivery_statistics |
| messaging:history | get_candidate_message_history |
| reports:read | get_daily/weekly/monthly_recruitment_report, get_candidate_growth_report, get_resume_upload_report, get_online_test_report, get_hiring_pipeline_report, get_skill_distribution_report |

Roles and their permissions (defined in `src/middleware/permissions.js`). The website has roles but no permission matrix, so this layer is stricter than the website:

* `RECRUITER` gets the standard set: dashboard, candidates, resumes, jd, tests, pipeline, talent and messaging.
* `HR_EXECUTIVE` gets the standard set plus members.
* `TEAM_LEAD` and `SENIOR_RECRUITER` get the standard set plus members and reports.
* `ADMIN` and `MANAGER` get everything, including `pii:read` (unmasked contact details) and `messaging:history`.
* An unknown or missing role gets nothing.

Every response has the shape `{ success, message, data, pagination?, meta: { generatedAt, timezone, notes?, untrustedContent? } }`. Errors look like `{ success:false, message, error:{ code } }` with `isError: true`. The codes are `INVALID_INPUT`, `NOT_FOUND`, `FORBIDDEN`, `UNAUTHENTICATED`, `NOT_SUPPORTED` and `INTERNAL_ERROR`. Internal details are never returned; they go to stderr.

### Gaps in the existing data model

These tools report what the data cannot answer instead of inventing it. Each response's `meta.notes` explains the limit.

* **Open positions:** job descriptions have no open/closed flag, so "open" means `status: SUCCESS`. The website dashboard shows a hard-coded 5.
* **Customized resumes:** the Resume Customizer does not store its output, so `get_customized_resume_details` returns `NOT_SUPPORTED`.
* **Resume parsing status and upload date:** neither is stored. Status is derived from the extracted fields; the date is the candidate record's `createdAt`.
* **Interviews:** there is one `interview` pipeline stage and no interview calendar. Interview and schedule tools use the online-test schedule (`InterviewSchedule`), and there is no "technical interview" stage.
* **Pipeline history:** only the current stage and `movedAt` are stored. Conversion figures are shares of the current distribution, and "hired this month" means moved to `selected` this month.
* **Messaging:** no message log exists. Tools report email templates and the `testLinkSent` flag only, and message content is never returned.
* **Test results:** there is no publish step. Results are auto-scored on submission. "Per-skill years of experience" does not exist either; experience is total years parsed from the resume text.
* **Organization isolation:** TPMS is single-tenant (no organization field on any model), so there is nothing to isolate across. Cross-organization access is not possible because there is only one organization. Multi-tenancy needs schema changes first.

### Example (actual output, synthetic database)

`get_candidates_by_skill { "skills": ["React.js","Node.js"], "limit": 2 }`:

```json
{ "success": true, "message": "Found 2 candidate(s) with the requested skills",
  "data": { "candidates": [
    { "candidateId": "6b239131ce0c48774ed035e9", "name": "Demo Asha Rao", "currentDesignation": "Full Stack Developer",
      "experienceText": "3 years", "experienceYears": 3, "skills": ["React.js","Node.js","MongoDB","Express.js","JavaScript"],
      "status": "ACTIVE", "source": "REFERRAL", "hasResume": true },
    { "candidateId": "6b239131ce0c48774ed035f8", "name": "Demo Rahul Mehta", "skills": ["React","Node.js","MongoDB","Redux"], "experienceYears": 2 } ] },
  "pagination": { "page": 1, "limit": 2, "total": 2, "totalPages": 1, "hasMore": false },
  "meta": { "timezone": "Asia/Kolkata", "notes": ["Experience years are parsed from the free-text \"total experience\" ..."] } }
```

`get_average_test_score { "title": "Java" }` returns `{ "attempts": 2, "averagePercentage": 60 }`. A RECRUITER calling `get_daily_recruitment_report` gets `{ "success": false, "message": "Your role (RECRUITER) lacks the \"reports:read\" permission", "error": { "code": "FORBIDDEN" } }`.

## Connecting ChatGPT (private, Phase 1F)

ChatGPT's custom MCP servers support **OAuth**, **No authentication**, or **both**. A static bearer token cannot be configured there, so `MCP_DEV_TOKEN` works only for the Inspector and other local clients. Source: [Add custom MCP server](https://developers.openai.com/api/docs/guides/custom-mcp-server).

That leaves two safe set-ups:

* **Real development data needs OAuth** (`MCP_OAUTH_MODE=builtin`, see "Built-in OAuth" below). An external provider such as Auth0 or Keycloak also works (`MCP_OAUTH_MODE=external`, `MCP_OAUTH_ISSUER`, `MCP_OAUTH_AUDIENCE`, `MCP_OAUTH_ROLE_CLAIM`).
* **A demo without login uses synthetic data only.** Set `MCP_ALLOW_ANONYMOUS_SYNTHETIC=true` and run `npm run seed:synthetic`. The server then connects to `tpms_mcp_synthetic` regardless of `MONGODB_URI`, refuses to start otherwise, and re-checks the database name on every unauthenticated request. Anonymous callers get `MCP_ANONYMOUS_ROLE` (default RECRUITER: no unmasked contacts, no reports, no message history).

Never expose real candidates, resumes or results through an unauthenticated public URL.

### Built-in OAuth 2.1 (ChatGPT sign-in with the TalentPool login)

With `MCP_OAUTH_MODE=builtin` this server is both the MCP resource server and the OAuth authorization server.

* **Where the endpoints come from.** `/authorize`, `/token`, `/register` (DCR) and `/revoke` are the MCP SDK's handlers (`@modelcontextprotocol/sdk/server/auth`). The SDK checks PKCE `S256` itself. The TalentPool parts are in `src/oauth/`.
* **Sign-in.** The user signs in on `/authorize` with their TalentPool username or email and password, using the same rule as the website's `AuthService.login`. The password is checked against the existing bcrypt hash and the account must be ACTIVE. Nothing is written to MongoDB, not even `lastLogin`.
* **Access tokens** are ES256 JWTs, `typ: at+jwt`:
  * `iss` is the origin of `MCP_PUBLIC_URL`; `aud` is `MCP_PUBLIC_URL`, the `resource` value echoed through the flow.
  * `sub` is the member id; `scope` is `tpms.read`; they expire after 1 hour.
* **On every MCP call** the server checks the signature, issuer, audience, expiry, not-before and scope. It then reloads the member and uses the role currently in the database, so disabling an account or changing a role takes effect immediately.
* **Refresh tokens** are random, stored only as SHA-256 hashes, rotated on every use and valid for 30 days. Reusing an old one revokes the whole chain.
* **What is stored locally.** The signing key, registered clients and refresh-token hashes are kept in `mcp/.oauth/` (git-ignored). Authorization codes (5 minutes, single use) and pending sign-ins (10 minutes, at most 5 password attempts) live only in memory.
* **Redirect URIs.** DCR only accepts the URIs in `MCP_OAUTH_ALLOWED_REDIRECT_URIS`: ChatGPT's `https://chatgpt.com/connector/oauth/<callback id>` (prefix match), `https://chatgpt.com/connector_platform_oauth_redirect`, and the MCP Inspector callbacks on `localhost:6274`.
* **Issuer identification.** `iss` is added to the success redirect and to our own error redirects. The SDK's parameter-validation redirects do not add it, so `authorization_response_iss_parameter_supported` is `false`. ChatGPT therefore uses its callback-ID redirect URI. CIMD is not offered (`client_id_metadata_document_supported: false`), so ChatGPT uses DCR.
* **The local dev token** still works only for direct localhost requests (MCP Inspector, the website's MCP Console). Through the tunnel only OAuth tokens are accepted.

| What | Value with the current tunnel |
|---|---|
| MCP resource (`MCP_PUBLIC_URL`) | `https://outer-graceful-overhead.ngrok-free.dev/mcp` |
| Issuer | `https://outer-graceful-overhead.ngrok-free.dev` |
| Protected resource metadata | `/.well-known/oauth-protected-resource` and `/.well-known/oauth-protected-resource/mcp` |
| Authorization server metadata | `/.well-known/oauth-authorization-server` |
| Authorization endpoint | `https://outer-graceful-overhead.ngrok-free.dev/authorize` |
| Token endpoint | `https://outer-graceful-overhead.ngrok-free.dev/token` (`client_secret_post` or `none` + PKCE) |
| Registration endpoint (DCR) | `https://outer-graceful-overhead.ngrok-free.dev/register` |
| Revocation endpoint | `https://outer-graceful-overhead.ngrok-free.dev/revoke` |
| Scope | `tpms.read` |
| Redirect URI ChatGPT uses | `https://chatgpt.com/connector/oauth/<callback id>` (shown on the plugin's settings page) |

When the ngrok URL changes, update `MCP_PUBLIC_URL` and `MCP_ALLOWED_HOSTS` and restart the server, then reconnect the plugin in ChatGPT. Issued tokens carry the old URL as audience and stop working.

Try the flow with fake data first: stop `npm start`, run `npm run start:oauth-synthetic` (same port and tunnel, synthetic database, prints a one-time password for the `demo.recruiter`, `demo.lead` and `demo.admin` sign-in accounts), connect ChatGPT, then stop it and start `npm start` again for real data.

### Demo instance for ChatGPT (no login, synthetic data)

`npm run start:demo` starts a second, separate instance on **port 8788**. It needs no login and shows only synthetic data. On every start it reseeds `tpms_mcp_synthetic`, sets anonymous mode, and accepts only localhost plus the tunnel hostname you pass in. Anonymous callers get the RECRUITER role. The real-data server (`npm start`, port 8787, token required) keeps running unchanged next to it.

```powershell
cd C:\Users\DELL\Desktop\talent-pool\mcp
npm run start:demo                                  # Secure MCP Tunnel: point tunnel-client at http://127.0.0.1:8788/mcp
npm run start:demo -- abc123.ngrok-free.app         # ngrok: pass the hostname ngrok prints
```

Point the tunnel or ngrok at **8788**, never at 8787. In ChatGPT choose **No authentication**.

**Fastest: Cloudflare Quick Tunnel.** It needs no account. `cloudflared.exe` (signed by Cloudflare, Inc.) is in `C:\Users\DELL\.local\bin`.

```powershell
cd C:\Users\DELL\Desktop\talent-pool\mcp
npm run chatgpt:demo      # opens the tunnel, starts the demo with that hostname, prints the ChatGPT URL
```

The command prints `https://<random-words>.trycloudflare.com/mcp`. The URL changes on every start, so update it in the ChatGPT plugin after a restart. Ctrl+C stops both the tunnel and the demo server. (ngrok was blocked by Windows Defender on this machine.)

Checked behaviour:
* Demo with no token: 200, returning the 10 synthetic candidates.
* Demo with a wrong token: 401. Demo with an unknown host: 403.
* Real server (8787) with no token: 401. Real server with the ngrok host: 403.

### Option A: OpenAI Secure MCP Tunnel (recommended)

The tunnel keeps port 8787 private. `tunnel-client` makes outbound HTTPS calls to `api.openai.com` and forwards MCP requests to the local server. Sources: [Secure MCP Tunnel guide](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels) and [openai/tunnel-client](https://github.com/openai/tunnel-client).

1. In [Platform â†’ Settings â†’ Tunnels](https://platform.openai.com/settings/organization/tunnels), create a tunnel (needs the Tunnels Read + Manage permissions) and associate it with your ChatGPT workspace. Note the `tunnel_id`.
2. Create a runtime API key that has Tunnels Read + Use.
3. Download `tunnel-client` for Windows from the [latest release](https://github.com/openai/tunnel-client/releases/latest), then run:

```powershell
$env:CONTROL_PLANE_API_KEY = Read-Host "Tunnel runtime API key"     # not saved in any file
.\tunnel-client.exe help quickstart
.\tunnel-client.exe init --profile tpms-local --tunnel-id tunnel_XXXXXXXX --mcp-server-url http://127.0.0.1:8788/mcp   # 8787 only with OAuth
.\tunnel-client.exe doctor --profile tpms-local --explain
.\tunnel-client.exe run --profile tpms-local        # keep running; local status UI on /ui
```

Then follow the shared steps below and choose **Connection: Tunnel**. MongoDB and the backend are never exposed: the tunnel only reaches `127.0.0.1:8787`.

### Option B: ngrok (temporary HTTPS URL)

```powershell
ngrok config add-authtoken <your-ngrok-token>
ngrok http 127.0.0.1:8788            # demo instance (synthetic, no login); use 8787 only together with OAuth
```

Add the ngrok hostname (for example `abc123.ngrok-free.app`) to `MCP_ALLOWED_HOSTS`, set `MCP_PUBLIC_URL=https://abc123.ngrok-free.app/mcp`, and restart the server. Use OAuth for real data, or anonymous mode with the synthetic database for a demo. Stop ngrok when you finish, because the URL is public while it runs.

### Add it in ChatGPT (both options)

1. In ChatGPT on the web, open [Plugins](https://chatgpt.com/plugins) and choose **+ â†’ Add custom MCP server**. Workspace admins may need to allow custom MCP servers first.
2. Enter the name **TalentPool AI Assistant** and the description *Access authorized recruitment, candidate, resume, hiring pipeline, JD matching, and online assessment information from TalentPool AI.*
3. For **Connection**, enter the server URL `https://<ngrok-host>/mcp`, or choose **Tunnel** and pick your tunnel.
4. For **Authentication**, choose **OAuth** for real data. Choose **No authentication** only for the synthetic demo.
5. Accept the risk notice and choose **Create as a plugin**, then install the plugin. Do not publish it.
6. In a chat, type `@TalentPool AI Assistant` and ask, for example: *How many candidates were added this week?*, *Show candidates with React.js and Node.js skills*, *What is the average score of the Java test?*, *Show the complete recruitment pipeline*. Every tool has `readOnlyHint`, so ChatGPT treats them as read actions.

## Security summary

* **Read-only.** Every Mongoose write method on every model throws. `autoIndex` and `autoCreate` are off. Tools accept only typed, Zod-validated fields (`.strict()`), never raw queries or pipelines. The database user should also be read-only.
* **Authentication.** Dev tokens are compared in constant time. OAuth JWTs are verified against JWKS. Failed authentication is rate-limited to 20 per minute per IP. Authenticated callers get `MCP_RATE_LIMIT_PER_MIN` (default 120) and requests are capped at 100 KB.
* **Authorization.** It runs inside each tool's wrapper, so no tool can skip it. Contact details are masked unless the caller has `pii:read` and asks with `includeContact: true`.
* **Host and origin checks** (DNS-rebinding protection), `helmet` headers, and a loopback-only bind.
* **Never returned:** passwords or hashes, phone numbers and emails (except masked or with `pii:read`), resume and photo paths or download links, test questions, options, answer keys and candidates' chosen answers, test-portal tokens, email template bodies, and connection strings.
* **Untrusted text.** Text from resumes and job descriptions is stripped of control and invisible characters and truncated. Responses that contain it carry `meta.untrustedContent`, plus `possibleInstructionsDetected` when injection patterns appear. The server instructions tell the model to treat such text as data.
* **Fairness.** Matching uses documented skills and experience only. The responses state that scores are aids for a human reviewer and not hiring decisions.
* **Audit log.** One JSON line per call on stdout: tool, caller id, role, outcome and duration. Arguments are logged as key/type/length only, never values.

## Production readiness checklist (not done in Phase 1)

- [ ] Dedicated MongoDB user with only the `read` role on the TPMS database, and a separate read-write user for the seeder.
- [ ] OAuth provider set up and tested end to end with ChatGPT, with a role claim mapped from TPMS members.
- [ ] Multi-tenancy (organization field plus filters) if TPMS ever serves more than one company.
- [ ] Audit logs shipped to central storage, with alerting on `auth_failed` spikes.
- [ ] Rate limits backed by a shared store (Redis) if more than one instance runs.
- [ ] Indexes on `candidates.createdAt`, `candidates.skills` and `hiringpipelines.stage` for large datasets. This server will not create them (autoIndex is off).
- [ ] A public HTTPS endpoint behind a reverse proxy for any non-private use. The tunnel does not support public plugin submission.
- [ ] Review of the stored resume data for GDPR/DPDP retention before exposing it to an LLM.
