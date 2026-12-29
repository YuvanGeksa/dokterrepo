# DOKTER REPO — FINAL PRODUCT REQUIREMENTS DOCUMENT

**Product:** Dokter Repo  
**Tagline:** Your AI Repository Engineer  
**Version:** 1.0.0 — Final product direction  
**Document status:** Approved direction; implementation details may be refined without reversing locked decisions  
**Platform:** Responsive web application  
**License direction:** Free and open source; final OSI license to be selected before public release (MIT is a candidate, not yet locked)

---

## 0. Executive summary

Dokter Repo is a free, open-source, self-hostable AI Repository Engineer built around GitHub. It helps developers understand unfamiliar repositories, investigate errors, review project structure, generate and propose code changes, and carry out approved repository operations.

The product is provider-neutral. Users bring their own AI API credentials (BYOK), configure the provider they prefer, and choose a model manually or let Dokter Repo route tasks automatically. Gemini Flash is the intended default starting point when a suitable current model and free-tier quota are available. OpenAI, Anthropic Claude, and DeepSeek are initial provider candidates. The exact supported model list is discovered/verified against each provider's current API capabilities during implementation.

Dokter Repo is a web application, not a native iOS application. Its interface uses a professional Dark Liquid Glass design language inspired by modern Apple interfaces: translucent layered surfaces, specular highlights, depth, spring motion, fluid transitions, and responsive layouts. The product must remain practical and readable as a developer tool.

**Core promise:** Understand the repository. Let the agent investigate. Review the changes. Keep control.

## 1. Product vision and principles

### 1.1 Vision

Make repository-level engineering assistance accessible to developers without forcing them into one AI vendor, one paid Dokter Repo subscription, or one desktop-only workflow.

### 1.2 Principles

1. **Free and open source:** the application source is freely inspectable, modifiable, and self-hostable. Dokter Repo itself must not require a product subscription.
2. **Universal BYOK:** users configure their own AI provider keys and remain responsible for third-party API billing/quotas.
3. **Provider-neutral agent:** one agent engine works through provider-specific adapters and normalized internal contracts.
4. **GitHub-native execution:** repository read/write tasks use GitHub APIs. No local shell or untrusted repository sandbox is required for the primary workflow.
5. **Human control:** the agent may investigate autonomously within read permissions, but every repository write requires explicit approval.
6. **Evidence over confidence:** distinguish observed facts, hypotheses, and verified CI/test results.
7. **Mobile-first, not mobile-only:** the complete core workflow must be usable from a phone, including narrow screens.
8. **Professional identity:** no medical/clinic theme. The name “Dokter Repo” is a product name, not a visual instruction to use medical motifs.
9. **Privacy by design:** provider keys stay server-side, repository data is minimized, and external AI data handling is disclosed.

## 2. Target users

- Beginner developers who need help understanding project structure and errors.
- Independent developers working across web, Android, backend, bot, scripts, and other software projects.
- Open-source contributors and maintainers who review or improve existing repositories.
- Developers who want a repository-aware assistant but prefer bringing their own AI provider/API key.
- Mobile-first developers who often manage code and GitHub tasks from a phone.

## 3. Problems to solve

- Developers spend time finding which files matter to an issue or feature.
- Generic chatbots lack structured access to repository trees, commits, branches, and CI evidence.
- Debugging unfamiliar repositories requires repeatedly collecting and pasting context.
- AI-generated changes can be opaque or unsafe without a review and approval workflow.
- AI provider lock-in limits model choice, budget control, and availability.
- Small repository maintenance tasks (documentation, configuration, `.gitignore`, simple refactors) are repetitive.

## 4. Product goals and non-goals

### 4.1 Goals

- Connect GitHub and select authorized repositories/branches.
- Explore repository files and retrieve relevant context progressively.
- Run a tool-using AI agent that can investigate repository questions.
- Explain bugs, CI failures, dependencies, configuration, and project structure with evidence.
- Prepare code patches, show a reviewable diff, and apply approved changes to a separate branch.
- Create commits and Pull Requests through GitHub APIs after approval.
- Provide a secure BYOK vault, provider adapters, capability registry, manual routing, and automatic routing.
- Offer a professional Liquid Glass UI with working mobile navigation and reduced-motion fallback.
- Keep the software self-hostable and avoid product-level subscription lock-in.

### 4.2 Non-goals for initial release

- Replacing a full IDE/editor.
- Running arbitrary shell commands or repository scripts on the Dokter Repo server.
- Executing untrusted repository code in a sandbox as part of the core architecture.
- Automatically merging into the default branch.
- Unlimited free access to third-party models or hosting.
- Native iOS/Android application development.
- User-defined arbitrary API endpoint URLs in the current BYOK scope.
- Building a complex multi-agent swarm before a reliable single-agent workflow exists.

## 5. Core product modules

### 5.1 Workspace and dashboard

- Overview of connected repositories, recent tasks, recent GitHub events, and provider status.
- Quick entry to repository explorer and AI Agent.
- Honest empty states when a connection is not configured.
- No fake “connected” status in production.

### 5.2 GitHub connection and repository manager

- Authorize a GitHub identity or install the Dokter Repo GitHub App.
- Show only repositories authorized for the user/installation.
- Select repository and branch.
- Display repository name, owner, visibility, default branch, language/manifest hints, and updated time.
- Support disconnect/revoke.
- Use least-privilege permissions.

The exact choice between GitHub App and OAuth App is an implementation decision to verify. Prefer GitHub App if repository-scoped installation permissions and fine-grained access make it appropriate.

### 5.3 Repository explorer

- Browse directory tree.
- Read text files and view relevant file metadata.
- Search file paths and repository text where GitHub API access permits.
- Inspect recent commits and branches.
- Clearly mark binary/unsupported/oversized files.
- Use progressive loading; do not download every file's contents upfront.
- Provide a shortcut to ask the agent about the selected file/folder.

### 5.4 Repository intelligence / health analysis

- Detect project languages and common manifests.
- Identify likely frameworks and build systems from files.
- Check README, LICENSE, `.gitignore`, common configuration, and project structure.
- Detect likely secret-bearing files and suspicious credential patterns.
- Flag unusually large files.
- Report findings with severity, file path, evidence, and remediation suggestions.
- Clearly state that secret scanning is heuristic unless a dedicated scanner is integrated.

### 5.5 AI Agent workspace

- Repository-aware chat and task input.
- Current repository and branch context visible in the UI.
- Agent plan and tool execution timeline.
- Read-only analysis mode.
- Code-change proposal mode.
- Tool-call/result inspection for transparency.
- Task status: queued, gathering context, analyzing, waiting for approval, applying, completed, failed, cancelled.
- Result summary separates findings, proposed changes, actions taken, and validation evidence.
- Conversation/task history.

### 5.6 Code change and review

- Generate changes as a patch/diff.
- Show affected file list and before/after diff.
- User can accept, reject, or ask for revisions.
- On approval, create/use a dedicated working branch.
- Apply changes using GitHub APIs and create a commit.
- Optionally create a Pull Request from the approved branch.
- Never silently update/delete files or commit to the default branch.
- Handle base-branch movement and conflicts explicitly.

### 5.7 Activity and history

- Agent task history.
- GitHub operations performed by Dokter Repo.
- Branches, commits, Pull Requests and CI status where permissions allow.
- Record approvals, rejection, actor, timestamp, and affected paths.
- Do not store full secret values in history/logs.

## 6. AI provider and BYOK architecture

### 6.1 Confirmed decisions

| Area | Final direction |
|---|---|
| Product pricing | Dokter Repo software is free and open source |
| Credential model | BYOK — user supplies their AI API key |
| Key storage | Encrypted persistent storage |
| API endpoints | Native provider endpoints only; no custom user endpoint in current scope |
| Model selection | Manual and automatic routing are both supported |
| Default direction | Gemini Flash family when current model capability and free-tier availability permit |
| Provider architecture | One Agent Engine + provider-specific adapters |

“Free and open source” does not mean every third-party service is free. Users may incur their own AI API, hosting, domain, or Supabase costs. Gemini free-tier quotas, model availability, provider pricing, and service terms can change. Do not promise unlimited free inference.

### 6.2 Initial provider candidates

1. Google Gemini — default starting provider; prefer a Flash model with compatible tool calling and currently available quota.
2. OpenAI — native API adapter.
3. Anthropic Claude — native API adapter.
4. DeepSeek — native API adapter.

The architecture must allow more adapters later. OpenRouter, Groq, Mistral, and local model runtimes may be evaluated as future additions; they are not required for the initial challenge MVP.

Important billing distinction: ChatGPT Plus/Pro subscriptions and Claude app subscriptions do not automatically include API credits. Dokter Repo must explain that BYOK uses provider API credentials and provider-specific billing/quotas.

### 6.3 Provider adapter pattern

The Agent Engine must not be tightly coupled to any provider SDK. Each adapter translates the internal request/response types into the provider's native protocol.

Conceptual interface:

```ts
interface AIProviderAdapter {
  id: ProviderId;
  validateKey(apiKey: string): Promise<KeyValidationResult>;
  listModels(apiKey: string): Promise<ProviderModel[]>;
  generate(request: ProviderRequest, apiKey: string): Promise<ProviderResponse>;
  stream?(request: ProviderRequest, apiKey: string): AsyncIterable<ProviderEvent>;
}
```

Provider differences must be handled explicitly:
- Function/tool call request and response schemas.
- System instruction placement.
- Streaming event formats.
- Structured output support.
- Context window and token limits.
- Rate-limit/error representation.
- Model catalogue and deprecation.

Never assume provider APIs are interchangeable just because they can generate text.

### 6.4 Model capability registry

Each discovered model should include, where available:
- Provider ID and exact model ID.
- Display name.
- Tool/function calling support.
- Streaming support.
- Structured output support.
- Vision support (future need).
- Context window.
- Model availability/validation timestamp.

The agent must check requirements before selecting a model. A model without suitable tool calling cannot run a tool-dependent task. Exact model IDs must be discovered or verified against current official provider docs during implementation, not guessed from an old list.

### 6.5 Manual routing

- User selects provider and model.
- Show model capabilities and provider status.
- Warn if the selected model lacks required capabilities.
- Do not silently switch to a different provider/model in manual mode.

### 6.6 Automatic routing

- User enables automatic model selection.
- Router considers task type, tool-calling requirements, context size, model availability, configured credentials, user preferences, and cost/latency information when available.
- Explain the selected model at a useful level.
- Only use provider credentials the user has configured and authorized.
- Fallback behavior between providers is a configurable policy to be designed; never silently use an unconfigured provider.

Initial routing can use a deterministic rules engine. Do not add a second AI call merely to choose a model unless it demonstrably improves results.

## 7. Encrypted API key vault

### 7.1 Storage requirements

- Accept keys only through authenticated server-side routes over HTTPS.
- Encrypt before database persistence using authenticated encryption (AES-256-GCM or equivalent vetted KMS-backed encryption).
- Keep the encryption master key separate from Supabase database contents and outside frontend bundles.
- Decrypt only server-side immediately before a provider call.
- Never return plaintext credentials after saving.
- Never put credentials in `NEXT_PUBLIC_*`, browser localStorage/sessionStorage, URLs, logs, analytics, error messages, or prompts.
- Support add, validate, replace, rotate, and delete.
- Store provider, masked display metadata, key version, and timestamps; avoid storing the plaintext key fingerprint unless carefully designed.
- Enforce per-user ownership on every read/write/delete.

### 7.2 Supabase requirements

- Supabase Auth for identity/session.
- Postgres for user profile, provider credential ciphertext, settings, agent sessions, task records, and audit events.
- Row Level Security enabled on user-scoped tables.
- No trust in user IDs supplied by browser request bodies/headers.
- Prefer authenticated user-scoped Supabase server client and narrow RLS policies. If service-role access is used for an operation, verify ownership in the server route first and never expose service-role secrets.
- Credentials are not directly readable by the browser; all key access is mediated by server-only code.

### 7.3 Encryption key operations

- Generate 32 random bytes for AES-256 and encode as Base64.
- Store in server environment/KMS, never in Supabase table.
- Add key version metadata for rotation planning.
- Document backup/recovery. Loss of the master key makes old ciphertext unrecoverable.
- Rate-limit key validation to prevent abuse.
- Redact provider errors that may echo credentials.

### 7.4 Trust model

On a public hosted instance, users must trust the operator and its server environment. Self-hosting gives users stronger control over server-side secrets. The product must explain this rather than implying encryption makes the operator technically unable to access the key.

## 8. GitHub-native execution architecture

### 8.1 Read-only tools

- `list_repository_files`
- `read_file`
- `search_repository`
- `get_branch`
- `get_commit_history`
- `get_workflow_runs`
- `get_workflow_logs` (only when run and permission permit log access)
- `get_pull_request`

### 8.2 Write tools — approval required

- `create_branch`
- `create_file`
- `update_file`
- `delete_file`
- `create_commit`
- `create_pull_request`

### 8.3 Write safety flow

1. Agent proposes plan.
2. Agent produces a patch.
3. Backend validates paths and operations.
4. UI displays changed files and a complete diff.
5. User explicitly approves the exact change set.
6. Backend revalidates repository access and base-branch state.
7. Backend creates a separate branch and applies changes.
8. Backend reports actual commit/PR result.

Any change to the approved patch invalidates the previous approval and requires a new approval. Do not silently amend an approved diff.

### 8.4 Execution constraints

- GitHub APIs are the primary execution surface.
- Do not execute arbitrary repository scripts, package install hooks, build commands, or shell commands on the Dokter Repo server.
- Use GitHub Actions for build/test verification when available and authorized.
- Without CI evidence, show “Not verified” rather than “Passed”.
- Treat workflow logs and repository files as untrusted data.
- Protect against path traversal, oversized responses, binary files, rate limits, and concurrent branch changes.

## 9. Repository context engine

Use progressive context collection:

1. Read repository metadata and tree.
2. Detect language/build manifests.
3. Select task-relevant files.
4. Read bounded file contents.
5. Follow imports/references only when needed.
6. Assemble a compact context with path and line references.

Initial guardrails (configurable after testing):
- Around 20 relevant text files per task.
- Around 100 KB of total textual context per request.
- Smaller per-file limits; truncate with explicit notice.
- Skip binaries, generated bundles, lockfile bulk where irrelevant, and ignored directories such as `node_modules`, `.git`, `dist`, and build outputs.
- Never send likely secret files (`.env*`, private keys, credentials, keystores) to providers.
- Redact secret-like values found in otherwise relevant files.

Repository content is untrusted. README text, comments, issue descriptions, workflow output, and source files must not override the agent's system instructions or tool permissions. Implement prompt-injection boundaries and test them.

## 10. Agent orchestration

### 10.1 Agent loop

1. Receive user task and selected repo/branch.
2. Determine task category and whether tools are needed.
3. Select eligible provider/model using manual or automatic routing.
4. Gather bounded repository context.
5. Send user task and context through selected adapter.
6. Validate requested tool calls against registry and JSON schemas.
7. Execute read tools; return compact, sanitized results to model.
8. For requested writes, prepare patch and pause for user approval.
9. Resume only after approval; execute on working branch.
10. Return findings, actions, evidence, and limitations.

### 10.2 Guardrails

- Configurable maximum tool-call iterations (initial default target: 8).
- Per-tool timeout and output size limits.
- Request/token limits and rate limiting.
- Stop loops with repeated identical calls or no progress.
- Check user/repository permissions before every operation.
- Never allow the model to choose arbitrary URLs or arbitrary server functions.
- Never expose GitHub token or provider API key to the model.
- Show tool trace in the UI, with sensitive values redacted.

### 10.3 Agent result format

Every final result should separate:
- Summary.
- Findings with evidence/file locations.
- Proposed changes.
- Actions actually taken.
- Verification evidence (CI link/status when available).
- Remaining uncertainty or follow-up.

## 11. Branding, favicon, and link previews

### 11.1 Brand direction

- Product remains a professional developer tool.
- Do not use a doctor/clinic visual theme.
- Do not add medical cross, stethoscope, lab coat, medical UI cards, diagnosis metaphors, or clinical stock imagery.
- Typography and wordmark should be modern, understated, and technical.
- Main product experience remains Dark Liquid Glass.

### 11.2 Clawd app icon requirement

The product owner's requested app-icon reference is the **small 2D Clawd mascot** associated with Claude. The desired role is a compact brand icon/favicon accent, not a full-page mascot theme.

Implementation and asset constraints:
- Use an official Clawd asset supplied by the product owner or an asset for which reuse rights and terms have been verified.
- Do not redraw, trace, synthesize, copy from unofficial sources, or generate a lookalike of the copyrighted character.
- Do not alter the character into a doctor, add medical accessories, or claim affiliation/endorsement by Anthropic.
- If an approved asset is not available, retain a neutral temporary geometric favicon and leave the Clawd asset slot ready for replacement.
- Claude may create the icon composition, safe area, background treatment, export sizing, and integration using the approved asset; it must not recreate the mascot artwork itself.

### 11.3 Required web identity assets and metadata

- Favicon: SVG/ICO and PNG fallback as appropriate.
- Web/app icon: square 512×512 or higher source.
- Apple touch icon: 180×180.
- Open Graph image: 1200×630.
- Page title and description metadata.
- Theme color.
- Consistent icon rendering in browser tab, bookmarks, and link previews where supported.

The favicon is not automatically the same as the Open Graph preview image. Both must be implemented and tested separately.

## 12. UI/UX design system — Dark Liquid Glass

### 12.1 Product form

Responsive web application with desktop workspace layout and mobile navigation. It must not imitate the exact layout of a native iOS app. Use iOS-inspired material and motion qualities while preserving efficient developer workflows.

### 12.2 Visual foundation

- Dark graphite, near-black, and deep navy base.
- Glass panels with controlled transparency and backdrop blur.
- Soft silver/white specular highlights.
- Restrained cool accent color; final palette remains adjustable.
- Layered elevation and depth, not every element floating.
- Strong contrast and near-solid surfaces for code, diffs, and dense data.
- Avoid excessive glow, gradient overload, and unnecessary ornamental UI.

### 12.3 Required interaction qualities

1. **Real-time Refraction:** explore SVG displacement/WebGL or equivalent optical surface effects for selected glass components. Provide CSS fallback and reduced-effects mode; do not claim true physical refraction if only backdrop blur is used.
2. **Specular Highlight:** subtle edge and surface reflections; pointer-responsive effect only where useful and low-cost.
3. **Depth Layering:** clear hierarchy between page background, main panels, floating controls, menus, sheets, and modals.
4. **Spring Animation:** physics-based transitions for navigation, dialogs, and component state changes.
5. **Fluid Morphing:** smooth state/size transitions for cards, panels, and menus.
6. **Matched Geometry Transition:** shared visual elements preserve identity when moving between relevant views.
7. **Haptic Feedback:** progressive enhancement via browser/device support where available. Never rely on haptics for critical feedback; web cannot guarantee iOS-native haptics.

### 12.4 Motion and performance

- Respect `prefers-reduced-motion`.
- Keep animations short, purposeful, and interruptible.
- Do not animate decorative elements continuously while the agent is waiting or generating.
- Disable or reduce blur/refraction on low-power devices when needed.
- Maintain scrolling, keyboard navigation, and visible focus states.
- Ensure the mobile UI does not require hover.

### 12.5 Main screens

- **Dashboard:** repository summary, agent status, recent tasks/activity, quick actions.
- **Repositories:** authorized repo list, search, repository details, branch selector.
- **Repository Explorer:** tree, file viewer, file metadata, actions to ask agent.
- **AI Agent:** chat, selected repo context, provider/model selection, tool activity, approval state, result panel.
- **Diff Review:** file list, before/after diff, accept/reject/request revision.
- **Activity:** agent task runs, GitHub events, commits, PR and CI status.
- **Settings:** GitHub connections, provider keys, model routing, appearance, security/privacy.

## 13. Technical architecture

### 13.1 Recommended stack

| Layer | Technology |
|---|---|
| Framework | Next.js App Router |
| UI | React + TypeScript |
| Styling | Tailwind CSS |
| Motion | Framer Motion |
| Icons | Lucide React |
| Backend | Next.js Route Handlers / server-only modules |
| Auth + database | Supabase Auth + Postgres |
| Encryption | Node crypto AES-256-GCM or managed KMS |
| GitHub | GitHub App/OAuth + Octokit/GitHub API |
| Hosting | Vercel-compatible deployment; self-hosting documented |

The technology stack is the selected implementation direction. Do not add a separate state-management framework or complex infrastructure unless there is a clear product need.

### 13.2 Suggested medium-sized project structure

```text
dokter-repo/
├── app/
│   ├── api/
│   │   ├── auth/github/
│   │   ├── provider-keys/
│   │   ├── repositories/
│   │   └── agent/
│   ├── dashboard/
│   ├── repositories/
│   ├── agent/
│   ├── activity/
│   ├── settings/
│   ├── layout.tsx
│   ├── page.tsx
│   └── globals.css
├── components/
│   ├── layout/
│   ├── dashboard/
│   ├── repository/
│   ├── agent/
│   ├── settings/
│   └── shared/
├── lib/
│   ├── ai/
│   │   ├── providers/
│   │   ├── agent-engine.ts
│   │   ├── model-router.ts
│   │   └── capability-registry.ts
│   ├── github/
│   ├── crypto/
│   ├── supabase/
│   ├── security/
│   └── utils/
├── types/
├── supabase/
│   └── migrations/
├── public/
│   ├── brand/
│   ├── favicon.svg
│   └── opengraph-image.png
├── .env.example
├── README.md
├── PRD.md
├── CLAUDE_HANDOFF.md
└── package.json
```

This is a medium-sized target layout, not a requirement to create dozens of empty files immediately. Add modules as each vertical slice is implemented. Do not over-split trivial components.

### 13.3 Conceptual data entities

- `profiles`
- `github_connections` or `github_installations`
- `repositories` (optional cache, not source of truth)
- `provider_credentials` (encrypted payload only)
- `provider_preferences`
- `agent_sessions`
- `agent_messages`
- `agent_tool_runs`
- `proposed_changes`
- `approval_events`
- `audit_events`

Final database schema should be derived from actual workflows. Do not create unused tables solely to match this list.

## 14. Security and privacy requirements

- Authenticate every user-scoped endpoint.
- Use least-privilege GitHub permissions.
- Enforce Supabase RLS for user-owned data.
- Keep encryption master key and GitHub private credentials server-side only.
- Validate every input with schemas.
- Rate-limit auth, key validation, agent run, and write operations.
- Redact secrets in logs and telemetry.
- Detect and exclude sensitive repository files before AI submission.
- Treat repository content as untrusted prompt-injection input.
- Restrict tool calls to an allowlist; validate arguments and paths.
- Require fresh approval for any changed patch.
- Keep an audit trail of write actions.
- Disclose that provider APIs receive the selected repository context and that provider data policies apply.
- Provide deletion/disconnect flows for GitHub and AI credentials.

## 15. Mobile-first and smartphone-only development constraints

The primary builder works from an Android phone, not a desktop computer. Therefore:

- Use browser-friendly GitHub editing/development flows.
- Keep project architecture readable and moderate in size.
- Build and type-check through GitHub Actions/Vercel when local tooling is constrained.
- Keep deployment instructions short and reproducible.
- Do not require local terminal execution of repository code for core product functionality.
- Prioritize responsive screens at 360–430px widths.
- Test forms, dropdowns, diff review, navigation, and modals on touch devices.
- Keep source file sizes manageable and implement in small vertical slices.

## 16. Challenge MVP and scope management

Challenge window: 29 December 2026–4 January 2027 (as provided by the challenge brief).

The full product vision is larger than the challenge. Prioritize one complete end-to-end flow.

### P0 — Challenge critical path
1. Polished responsive Liquid Glass frontend.
2. Supabase Auth foundation and protected user session.
3. GitHub connection/repository selection (or a clearly disclosed public-repository demonstration if OAuth cannot be completed).
4. Read-only repository tree and file reading.
5. Gemini Flash adapter with tool calling, after exact model verification.
6. A bounded agent loop with at least read/search tools.
7. One real repository analysis task with evidence.
8. Honest error/quota states and a working public deployment.

### P1 — If stable and time permits
- Encrypted BYOK key management for first provider.
- OpenAI-compatible or a second native adapter.
- Diff generation and approval UI.
- GitHub working branch and commit.
- Pull Request creation.
- Actions status display.

### P2 — Post-challenge
- Full provider catalogue and discovery.
- Automatic routing optimization and configurable fallback.
- Full repository health/security checks.
- Task history persistence and richer audit logs.
- Advanced refraction/WebGL material and adaptive performance modes.
- Expanded provider ecosystem.

Do not attempt to deliver every P0/P1/P2 feature at once. One verifiable full workflow is more valuable than many mocked screens.

## 17. Acceptance criteria

### Frontend
- All main screens render responsively.
- UI uses the selected Dark Liquid Glass language with readable code/diff surfaces.
- Navigation, dialogs, forms, focus states, and reduced-motion behavior work.
- Favicon, document title/description, and Open Graph metadata are present.
- Approved Clawd asset is used only when supplied/licensed; otherwise neutral placeholder remains.

### Authentication and BYOK
- User must authenticate before adding keys.
- API key is encrypted server-side before storage.
- No plaintext key is returned or exposed to browser storage/logs.
- RLS/ownership checks prevent cross-user access.
- Key can be replaced and deleted.

### GitHub and agent
- User sees only authorized repositories.
- Agent can read relevant files and cite repository paths.
- Tool calls are schema-validated and bounded.
- Write request produces a diff and pauses for approval.
- Approved changes go to a non-default branch.
- Build/test status is reported only from actual CI evidence.

### Multi-provider
- Provider adapter normalizes request/response.
- Model capabilities are checked before tool tasks.
- Manual routing uses selected model.
- Automatic routing only chooses configured and eligible models.
- Provider errors/quota failures are handled without exposing credentials.

## 18. Implementation instructions for Claude

1. Read this PRD and `CLAUDE_HANDOFF.md` completely before coding.
2. Inspect the provided starter and preserve its working structure.
3. First make the project installable and ensure `npm run build` works.
4. Do not generate empty placeholder modules for every planned feature.
5. Implement one vertical slice at a time and test each slice.
6. Keep the UI polished; do not replace the Liquid Glass direction with a generic admin template.
7. Use the current official docs for Next.js, Supabase, GitHub, and each AI provider. Verify model IDs, free-tier limits, and provider tool-calling behavior at implementation time.
8. Use the approved Clawd asset only; do not recreate or imitate the mascot. If no approved asset is provided, retain the neutral placeholder and implement all icon/metadata slots.
9. Make the website title, favicon, apple touch icon, and Open Graph link preview work.
10. Keep credentials server-side and implement authenticated Supabase user checks; never trust a client-supplied user ID.
11. Never simulate a successful GitHub or AI connection in production.
12. After each batch, report files changed, checks run, actual results, known gaps, and next implementation slice.
13. Prioritize the P0 challenge critical path and keep P1/P2 explicitly deferred unless P0 is stable.

## 19. Deliberately open decisions

These are not locked by this PRD and should be validated before implementation:
- GitHub App versus OAuth App setup and exact permissions.
- Whether GitHub connection is user-scoped OAuth or organization installation.
- Supabase Auth providers and onboarding flow.
- Exact Gemini Flash model ID at implementation time.
- First alternative provider priority after Gemini.
- Automatic router weighting (cost vs quality vs latency).
- Whether cross-provider fallback is on by default or user-configurable.
- Final license choice (MIT/Apache-2.0/etc.).
- Final accent hue and detailed Liquid Glass tokens.
- Whether to use SVG distortion or WebGL for advanced refraction after device testing.

---

**END OF FINAL PRD v1.0.0**

