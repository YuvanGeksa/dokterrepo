# Dokter Repo — implementation and verification status

**Base archive:** `dokter-repo-agent.zip` (Phase 6 continuation supplied for this task)  
**Product specification:** `PRD.md`, v1.0.0  
**Status:** Engineering continuation with targeted security fixes. **Not a production-ready release.**

## 1. Executive result

The supplied Phase 6 project structure was preserved. The code was audited against the PRD and the previous status document; the changes below are targeted additions to the existing Next.js App Router application, not a rewrite.

The most important change is the repository write trust boundary: the browser can no longer submit the file contents to commit. Proposed changes are persisted server-side, canonicalized and hashed, approved through a short-lived HMAC receipt, revalidated against GitHub, and atomically consumed before a GitHub write. Repository access is now checked against repositories actually exposed by the GitHub App installations visible to the user's GitHub App user token; merely being public/readable is not treated as sufficient authorization.

**Completed in code:** server-side proposal persistence, approval binding, one-shot status transitions, repository-installation checks, reviewed-file/base-SHA revalidation, isolated working-branch commit flow, PR source/target checks, provider adapter gap closure for Anthropic, bounded agent tools, and a test-runner/CI configuration.

**Not verified:** full dependency installation, lint, TypeScript typecheck, the automated test suite, production build, Supabase migration execution, and live GitHub/Supabase/provider operations. The package registry was unavailable during this run. This document deliberately does not describe the application as complete or production-ready.

## 2. What was inspected

- Extracted and inspected the uploaded Phase 6 ZIP and its project structure, including app routes/pages, components, `lib` modules, SQL migrations, configuration, docs, public assets, and existing tests. The archive contained a `node_modules` directory skeleton with **zero regular files** plus a TypeScript build-info cache; neither is included in the final package.
- Read the supplied `PRD.md` and the original `IMPLEMENTATION_STATUS.md`.
- Compared the previous implementation notes against the actual route handlers and UI requests; the original status document did not describe every gap in the actual code.
- Reviewed the existing dependency manifest/lockfile, TypeScript configuration, ESLint configuration, GitHub Actions workflow, and `.env.example`.
- No `CLAUDE_HANDOFF.md` was present in the supplied ZIP, although the PRD's implementation instructions refer to it. No missing handoff content was inferred or fabricated.

## 3. PRD traceability

| PRD area | Current implementation state | Evidence / limitation |
|---|---|---|
| Product principles: free/open source direction, BYOK, provider-neutral, human approval | Partially implemented | Existing app and provider-key architecture retained. No final OSI license decision; MIT file is explicitly only a candidate. |
| Responsive Dark Liquid Glass UI and main screens | Partially implemented | Dashboard, repositories, agent, activity, settings, shared shell and styling exist. Mobile/device and accessibility acceptance testing was not run. |
| Supabase Auth and protected routes | Implemented in code; live unverified | Existing Supabase server client, auth flows and protected pages/routes retained. No real project credentials or live session test. |
| Encrypted BYOK | Implemented in code; live unverified | AES-256-GCM server module; plaintext is not returned after save; provider rows are user-scoped through server-authenticated ownership and server-only service-role calls. Requires a separate 32-byte `BYOK_ENCRYPTION_KEY_BASE64`. Key rotation/recovery workflow is not automated. |
| GitHub connection | Partial; live unverified | Current flow is GitHub App user authorization (OAuth) and stores the token encrypted. It does **not** exchange installation tokens. Setup docs describe the current flow and required permissions. |
| Authorized repository list and repository APIs | Implemented in code; live unverified | Repository list derives from visible GitHub App installations. New `hasInstalledRepositoryAccess()` checks each selected repository against paginated installation repository lists before repository reads, agent work, proposal approval or writes. Pagination is intentionally bounded at 20 pages of 100 and fails closed above that. |
| Repository explorer / read context | Partially implemented | Branches, tree, blobs and commit history plus bounded agent read/search tools exist. No full-text GitHub search API, CI workflow/log reader or complete repository intelligence dashboard. |
| Agent loop / provider adapters | Partially implemented | Gemini, OpenAI-compatible, DeepSeek and Anthropic adapters are registered. Iterations are capped at 8 turns, tool calls at 8 total, and the run has a time budget. Capability checks are regex/model-family heuristics, not a complete live capability registry with guaranteed context-window metadata. |
| Gemini Flash default direction and automatic/manual routing | Partial | Model catalogue is fetched from providers and deterministic routing prefers Gemini. Exact model capabilities, quota and current default model availability were not live verified. Manual mode does not intentionally fall back to another provider. |
| Diff review / explicit approval | Implemented in code; live unverified | UI asks for an explicit approval action and displays the proposed changes. Server-side proposal and receipt binding are described below. No browser-controlled file contents are accepted by the commit action. |
| Commit to a working branch | Implemented in code; live unverified | Changes are created from the immutable reviewed base into a random `dokter-repo/*` branch. The original/source branch is not updated. GitHub write permissions and real API behavior were not exercised. |
| Pull Request creation | Implemented in code; live unverified | Validates source branch head, target branch existence, target branch name, and proposal state before opening PR. Real PR creation was not exercised. |
| Activity/task history | Not complete | The Activity page remains an honest placeholder. Persistent conversation/task history and a complete audit feed are not implemented. Approval lifecycle state is persisted in `change_proposals`. |
| Repository health / heuristic secret scanning | Partial | Read/write path checks and secret-file/value heuristics exist. This is not a dedicated secret scanner and should not be described as comprehensive security scanning. |
| CI status and workflow logs | Not complete | No complete GitHub Actions run/log inspection module or CI status reporting feature. The repository's own GitHub Actions workflow was added/updated, but was not run in GitHub during this task. |
| Advanced refraction, WebGL, haptics, geometry morphing | Not verified / deferred | Existing visual styling remains. No claim of physical refraction or guaranteed browser haptics. |
| Branding assets and metadata | Partial | Neutral placeholder branding is retained because no approved Clawd asset was supplied. Favicon/app/Apple touch/OG image files and layout metadata exist; browser/link-preview rendering was not externally verified. |
| Self-hosting and reproducible deployment | Partial | README and setup docs were added/updated, but full installation/deployment was not verified in a working dependency/network environment. |

## 4. Audit findings and decisions

### Findings in the supplied Phase 6 code

1. `app/api/agent/apply/route.ts` accepted change content from the browser. A client could alter the after-content after seeing a diff; the previous SHA check did not bind the server to the exact reviewed patch.
2. There was no persisted proposal record or server-verifiable approval receipt, and no atomic one-shot state to stop two concurrent or replayed commit requests.
3. The agent checked that a branch SHA matched the client's supplied SHA, but a readable public repository was not itself proof that the repo belonged to a GitHub App installation authorized for this account.
4. The test source files existed, but the project did not have a `test` script or supported test runner wired into CI. The prior status text saying tests were absent was imprecise: test files existed; executable runner configuration did not.
5. The settings/key-validation path accepted Anthropic credentials, but the provider registry lacked an Anthropic adapter.
6. GitHub JSON requests did not consistently preserve caller headers / set content type, and `204 No Content` responses were parsed as JSON.
7. Repository tool reads and proposed writes needed stricter size, symlink, secret-file/value, path and branch checks.
8. Some dashboard/activity labels implied readiness or live metrics that were not backed by persisted data.

### Conflicts with previous status notes

- The 8-turn ceiling, source-branch SHA check, and PR source/target validation were indeed already present in the supplied Phase 6 continuation and were retained.
- The status document's remaining approval and persistence items were valid and have now been implemented in code.
- The status document said there was no test runner; inspection found test files but no runnable package script/runner. A supported Node test entry point was added without adding another package dependency.
- The previous notes did not mention the missing Anthropic adapter or the gap between GitHub token readability and App-installation authorization; both were corrected.

### Conservative decisions

- Keep the GitHub App user authorization token flow already in the code. Do not silently redesign it into an installation-token/JWT architecture. Installation membership is verified using endpoints available to a GitHub App user access token. GitHub documentation identifies these endpoints and the Metadata read permission for listing repositories accessible to the user token; the live integration still must be tested against the actual App configuration.
- Do not add shell execution, package installation, repository scripts, or a local untrusted-code sandbox.
- If an approval has been consumed and the upstream GitHub operation fails or becomes ambiguous, do not replay it. Reconcile the GitHub state manually and create a fresh proposal for another attempt.
- Fail closed if installation pagination cannot be completed within the configured bound.

## 5. Changes made

### Approval and proposal security

- Added `supabase/migrations/0004_change_proposals.sql` for persistent per-user proposals, canonical changes, diff hash, expiry, receipt hash, status and resulting GitHub branch/commit/PR metadata. RLS is enabled and direct `anon`/`authenticated` access is revoked; server routes use authenticated user identity plus server-only service-role access.
- Added `lib/agent/proposals.ts` to validate, canonicalize and sort the changes, impose limits (20 files, 100 KB per before/after value, 500 KB aggregate), compute SHA-256 diff hashes, check expiry, and perform atomic status compare-and-set transitions.
- Added `lib/agent/approval.ts` to sign short-lived approval receipts with HMAC-SHA256 using a separate 32-byte `APPROVAL_RECEIPT_SECRET_BASE64`. Claims bind proposal ID, authenticated user ID, repository, source branch, base SHA, canonical diff hash, expiry and a random nonce. The database stores the receipt hash, not the plaintext receipt.
- `app/api/agent/route.ts` persists the server-created proposal. The browser receives the proposal ID and display-only diff. The selected branch must still match its selected SHA before the agent starts.
- Replaced the write contract in `app/api/agent/apply/route.ts`: approve accepts only a proposal ID; commit accepts the proposal ID, short-lived receipt and title; PR accepts proposal ID, title and selected target branch. The commit route reads the actual changes only from the server-side proposal row.
- Approval and consumption transitions include conditional matching of proposal ID, owner, expected status, canonical diff hash and approval token hash. PostgreSQL's conditional update is used as the one-shot compare-and-set, so concurrent/replayed requests cannot both consume the same approved row.
- Before commit, the server revalidates proposal expiry, HMAC claims, receipt hash, current source branch SHA, base tree and exact current file contents. New files must still be absent; modified/deleted paths must be ordinary supported blobs and must match the reviewed `before` content. Symlink/submodule entries are rejected.
- The commit is based on the reviewed base SHA and creates a random `dokter-repo/*` branch. It never updates the source/default branch. The source branch is checked again during preparation and after branch creation; when a movement is detected, the new branch is removed on a best-effort basis.
- PR creation requires a committed proposal, validates a non-Dokter-Repo target branch, checks source branch head against the saved commit SHA, checks the target branch, then claims a one-shot `pr_pending` state before calling GitHub.
- The UI review component no longer submits the change contents as commit input; it calls approve, then commit with the issued receipt.

### Repository access and input hardening

- Added `lib/github/access.ts` and wired it into repository API operations, agent execution, and approval/write operations. It checks the selected repo against `/user/installations` and each `/user/installations/{id}/repositories` listing, including bounded pagination. A readable public repo outside an authorized App installation is denied.
- Added/used conservative repository and branch validators.
- Hardened writable paths against traversal, absolute paths, backslashes, control characters, `.git`, secret-bearing filenames and `.github/workflows/*` paths.
- The agent cannot stage symlink changes, oversized files or likely secret-bearing content; proposal changes are unique by path and no-op diffs are rejected.
- Repository tree and blob reads are bounded; truncated/oversized trees and files are not silently treated as complete context.
- Tightened same-origin checking for authenticated write routes.
- Fixed GitHub request header handling and 204 response parsing. Provider HTTP error bodies are no longer reflected to clients, avoiding accidental credential echoes.

### Provider / agent / UI / developer workflow

- Added a native Anthropic Messages API adapter and registered it, matching the existing accepted Anthropic BYOK path.
- Kept the 8-turn limit and added an 8-total-tool-call ceiling plus a bounded run deadline.
- Added a Node built-in test-runner entry point using the existing TypeScript compiler (no test runner download during test execution), a test aggregator, and CI commands for install, lint, typecheck, tests and build.
- Updated GitHub Actions workflow to run all checks after `npm ci`.
- Updated the dashboard and shell copy so unimplemented activity, health and connection state are not presented as live/connected data. Metadata avoids claiming an already-finalized open-source license; the MIT file remains a candidate pending the PRD release decision.
- Updated README, Supabase/GitHub setup instructions and `.env.example`, including `NEXT_PUBLIC_SITE_URL` and separate server-only encryption/receipt secrets. Removed unused GitHub App ID/private-key/webhook variables from the template because the current OAuth-token integration does not use them.

## 6. Approval and write trust model

The intended sequence is:

1. User selects a repository and branch. The server verifies that the repository belongs to a GitHub App installation visible to that authenticated GitHub user token, then verifies the branch head SHA.
2. Agent tools are read-only except for in-memory proposed changes. It cannot call GitHub write endpoints.
3. The server validates and canonicalizes the proposal and inserts it with the authenticated Supabase user ID, repository, branch, base SHA, diff JSON, hash and 15-minute proposal expiry.
4. The UI displays the diff. A deliberate approval action requests an approval receipt; the server verifies proposal ownership, canonical diff hash, expiry, repository installation access and source branch SHA.
5. Server creates a receipt bound to user/repo/branch/base SHA/diff hash with at most five-minute lifetime, stores its hash and atomically changes `pending` to `approved`.
6. Commit request returns only proposal ID + receipt + commit title. Server verifies signature/claims/database receipt hash, rechecks source branch and exact before-content, and atomically changes `approved` to `consumed` before any GitHub write.
7. Server creates tree/commit from the stored changes and creates a separate random working branch. The base/source branch is never updated.
8. PR request verifies the saved working branch still points at the saved commit and the target branch exists, claims `pr_pending`, then opens the PR.

### Failure semantics

- Expired or stale proposals require a new agent run.
- A consumed approval cannot be replayed. If the GitHub API fails after consumption, or the result is ambiguous after a network failure, manually inspect GitHub and reconcile the state; use a fresh proposal for another attempt.
- If a PR attempt is claimed and GitHub fails/response becomes ambiguous, the proposal stays `pr_pending`; do not retry it automatically, to avoid duplicate PRs. Manual reconciliation is required.
- The service-role key and both server-side master keys remain trusted server secrets. A hostile database/service-role operator remains inside the trust boundary; encryption and HMAC do not make the operator unable to access data.

## 7. Tests and checks

### Added/updated automated test coverage (source present; suite execution blocked)

- Approval receipt claim binding, signature tampering and expiry.
- Canonical diff ordering/hash stability and tamper detection.
- Duplicate, protected, no-op and oversized change rejection.
- Atomic compare-and-set replay/concurrency behavior and matching diff/receipt hashes.
- Branch/repository/path validation.
- GitHub App installation repository membership, including a later pagination page and denial when a repository is not in an installation.
- Anthropic tool-call/result normalization.
- Agent read protections, secret redaction and total 8-call budget.
- Provider error-body suppression to avoid reflecting API credentials returned by an upstream service.
- Existing provider adapter and change-staging tests.

### Executed checks in this environment

| Command / check | Result | Evidence / reason |
|---|---|---|
| `npm ci --no-audit --no-fund` (attempted with retry/timeout limits) | **Failed / timed out** | Registry DNS/network failure (`EAI_AGAIN registry.npmjs.org`); dependency tree remained incomplete. |
| `npm test` | **Failed before test cases ran** | New runner starts, but `server-only` is absent because dependencies are not installed. This is an environment/dependency failure, not a passing test suite. |
| `npm run lint` | **Not runnable** | Exit 127: `eslint: not found`. |
| `npm run typecheck` | **Not runnable** | Exit 2: missing type-definition packages (`estree`, `json-schema`, `json5`, `node`, `react`, `react-dom`) in the incomplete dependency tree. |
| `npm run build` | **Not runnable** | Exit 127: `next: not found`. |
| TypeScript syntax transpilation scan | **Passed (syntax only)** | Global TypeScript compiler scanned 53 `.ts`/`.tsx` source files; 0 syntax diagnostics. This is not a project typecheck. |
| Runtime smoke test | **Passed (narrow scope)** | Exercised HMAC receipt signing/claim binding/tamper/expiry and GitHub installation-membership helper using temporary runtime shims/mocked GitHub fetch. This is not the automated suite or a live GitHub call. |
| Supabase SQL migrations | **Not run** | No configured Supabase project/credentials; migration `0004` has not been applied to a live database. |
| Live GitHub OAuth/App/repository access/commit/PR | **Not run** | No GitHub App/user token or disposable test repository credentials. |
| Live Gemini/OpenAI/Anthropic/DeepSeek API calls | **Not run** | No real provider credentials; adapter protocol correctness is only code/test-source reviewed. |

The test runner now uses the already-declared TypeScript dependency and Node's built-in test facility. Once `npm ci` succeeds, run `npm test`; do not interpret the source tests as executed until a successful TAP report is produced.

## 8. Required environment and deployment notes

- Run all SQL migrations `0001`–`0004` in ascending order.
- Configure Supabase URL/anon key and keep `SUPABASE_SERVICE_ROLE_KEY` server-only.
- Set independent 32-byte Base64 values for `BYOK_ENCRYPTION_KEY_BASE64` and `APPROVAL_RECEIPT_SECRET_BASE64`; do not reuse one key for both purposes.
- Set `NEXT_PUBLIC_SITE_URL`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, and `GITHUB_APP_SLUG`.
- Current GitHub App setup needs Metadata read-only, Contents read/write, and Pull requests read/write permissions for the current workflow; install it only on repositories intended to be available.
- The current GitHub flow uses a GitHub App user authorization token, not installation-token exchange. GitHub documents that a GitHub App user access token can enumerate visible installations and list repositories for an installation; the repository listing endpoint requires Metadata read permission. This flow must still be verified with the real App configuration and a disposable repo.
- User-facing model IDs and capability eligibility should be checked against the current provider catalog. The present capability regexes are conservative heuristics, not provider-certified capability data.

## 9. Remaining work before production/public challenge claims

1. Install dependencies successfully and run lint, typecheck, `npm test`, and production build; fix any failures revealed by those real checks.
2. Apply and validate migrations in a disposable Supabase project; test sign-up, sign-in, key save/replace/delete, ownership isolation and rate limits.
3. Create/configure the actual GitHub App, verify OAuth callback/cookies and Metadata/Contents/Pull requests permissions, test repo pagination/authorization and all read/write flows against a disposable repository.
4. Add route-level integration tests for proposal creation, cross-user receipt rejection, stale base SHA, commit failures after consumption, PR duplicate protection, and branch movement races.
5. Complete persistent task/conversation history, activity/audit UI, CI workflow/log inspection and repository health reporting if these remain in release scope.
6. Verify responsive and accessibility acceptance on 360–430 px touch devices, reduced motion, focus states and link previews. Do not add Clawd artwork unless an approved licensed/supplied asset is available.
7. Reassess the model capability registry and automatic routing with live provider catalogs, context limits, quotas and actual tool-call tests.

**Final status:** substantial security and integration code has been added, but installation, project checks, database migrations and live integrations remain unverified. This archive is suitable for continued engineering and verification, not a production-ready release claim.
