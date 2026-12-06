# LeetSync — Project Instructions

## Project overview

LeetSync is a Google Chrome extension that connects LeetCode with GitHub. Its goal is to let users synchronize their accepted coding solutions to a selected GitHub repository with minimal effort and monitor their LeetCode progress from a convenient dashboard.

Repository: https://github.com/maciejdrywa/leet-sync

The product is intended to simplify maintaining a coding portfolio without requiring users to manually copy solutions or create commits. Preserve user control over repository selection, authentication, and synchronization behavior. Google Chrome is the only currently targeted browser; cross-browser support is out of scope unless explicitly requested.

## Technology stack

- Chrome Extension Manifest V3 and Chrome Extension APIs.
- React, TypeScript, Vite, and `@crxjs/vite-plugin`.
- Tailwind CSS v4, shadcn/ui, Base UI, Lucide React, and Motion.
- `graphql-request` for LeetCode GraphQL integration.
- GitHub REST API for repository operations and solution synchronization.
- npm and `package-lock.json` for dependency management; ESLint for linting.
- The current architecture is extension-based. Whether to introduce a separate backend in the future remains undecided. Do not introduce one or commit to a permanently backend-free architecture without discussing the trade-offs with the developer.

Use `package.json` and the lockfile as the source of truth for dependency versions.

## Architecture

| Component | Responsibility |
| --- | --- |
| Popup (`index.html`, React UI under `src/`) | Account connection, repository selection, progress dashboard, synchronization status and user interactions. |
| Background service worker (`src/background/index.ts`) | Extension messaging, privileged operations, authentication coordination, API requests and synchronization orchestration. |
| Content script (`src/content/index.ts`) | Observe LeetCode problem pages and detect relevant submission events. Keep page integration isolated from business logic. |
| Chrome storage | Persist necessary settings and synchronization state; minimize sensitive data retention. |
| `manifest.json` | Extension entry points, permissions, allowed hosts, metadata and icons. |
| `vite.config.ts` | Build and extension bundling configuration. |
| `PRIVACY.md` | Privacy commitments and data handling disclosures. |

The manifest currently registers the content script on `https://leetcode.com/problems/*` at `document_idle`, and declares `storage`, `identity`, `cookies`, and `scripting` permissions. Host permissions cover GitHub, the GitHub API and LeetCode. Verify these against the local manifest before changing them.

Inspect the existing source tree before creating modules. Follow its naming conventions and reuse existing services, hooks, types and utilities rather than creating parallel implementations.

## Core functionality and integrations

### GitHub

- Support authentication, account information and repository selection.
- The intended authentication design uses OAuth with PKCE and `chrome.identity.launchWebAuthFlow`. Verify the existing implementation and provider requirements before modifying it.
- Validate OAuth state and callback data. Never embed a confidential OAuth client secret in extension code or Vite environment variables shipped to the browser.
- Use the GitHub REST API for repository operations. For file synchronization, prefer the repository Contents API where appropriate; handle existing file SHAs, conflicts, branch selection, permissions and rate limits.
- Never write to a repository that the user has not selected or authorized.

### LeetCode

- Integrate with the user's existing authenticated LeetCode session and GraphQL endpoint (`https://leetcode.com/graphql/`).
- Session cookies such as `LEETCODE_SESSION` are sensitive. Access them only where necessary; never forward them to GitHub or unrelated services.
- Treat LeetCode's web API and page structure as potentially unstable. Isolate queries, response types and page selectors so changes are easy to maintain.
- Retrieve user progress and submission metadata using the existing integration patterns.

### Solution synchronization

LeetSync must support two synchronization modes:

- **Manual synchronization:** The user explicitly triggers synchronization through a button. This is the currently implemented synchronization path. Inspect the existing implementation before modifying it.
- **Automatic synchronization:** The extension detects an accepted LeetCode submission and synchronizes it without requiring a button click. This is planned and not yet implemented. Preserve manual synchronization when adding automatic synchronization.

Both modes should reuse the same synchronization logic where practical. Respect user preferences for automatic synchronization; the exact settings UI and default behavior have not been decided.

The intended workflow is:

1. The user connects their accounts and selects a destination repository.
2. The extension detects or retrieves an accepted submission.
3. Submission ID, problem identifier, language and submitted source code are validated.
4. The background layer checks the destination and synchronization state.
5. The accepted solution is written to the selected GitHub repository.
6. The extension reports success or failure and updates local synchronization state.

Only synchronize accepted submissions. Do not mistake pending, rejected or unsaved editor content for an accepted solution. Prevent duplicate processing and make retries safe. Mark synchronization successful only after GitHub confirms the write. Preserve existing repository layout and commit conventions until a new policy is approved.

#### Proposed solution versioning (not finalized)

The developer is considering retaining a new version of a solution each time a distinct submission receives an Accepted verdict, rather than overwriting previous solutions. The proposed version identifiers are sequential, zero-padded numeric indices beginning at `000`, followed by `001`, `002`, and so on.

- Treat this as a proposed design, not an implemented feature or a final requirement.
- Distinguish a genuinely new accepted submission from repeated processing of the same submission ID. Retries or overlap between manual and automatic synchronization must not create unintended additional versions.
- The version numbering scope (per problem or per problem and language), file naming and directory layout, handling of existing repositories, and concurrent index allocation remain open decisions.
- Before implementing versioning, discuss these decisions with the developer. Do not silently overwrite previous solutions or change existing repository conventions.

### Dashboard

Display available LeetCode progress, account connection status, selected repository and synchronization feedback. Reuse existing visual conventions. Handle loading, empty, disconnected and error states explicitly.

## Chrome extension constraints

- Manifest V3 service workers can be suspended at any time. Do not rely on global in-memory state surviving between events.
- Register background event listeners in a lifecycle-safe manner. Persist essential state and design recoverable operations.
- Keep privileged requests and authentication logic out of page scripts. Treat incoming messages and page data as untrusted; validate message types, payloads and senders where appropriate.
- Use typed message contracts for communication between the popup, content script and service worker.
- Account for LeetCode single-page navigation and avoid duplicate observers or listeners.
- Request only necessary permissions and hosts. Do not weaken CSP or introduce remotely hosted executable code.

## Coding conventions

- Use English for source code, identifiers, comments, documentation and UI copy unless explicitly requested otherwise.
- Prefer strict TypeScript types; avoid `any`, unsafe assertions and unvalidated API responses.
- Keep React components focused, use hooks for reusable stateful logic, and separate API access from presentation.
- Reuse existing shadcn/ui components and Tailwind styling. Preserve accessibility, keyboard navigation and consistent loading/error feedback.
- Prefer small, composable functions and clear domain-specific names over unnecessary abstractions.
- Handle async failures explicitly. Do not silently swallow exceptions or expose sensitive response bodies in logs.
- Avoid unrelated refactors, new dependencies and architectural changes unless justified by the task.

## Security and privacy

- Never hardcode, commit, log or disclose access tokens, session cookies, secrets or real user credentials.
- Browser extension storage is not a secure secret vault. Restrict access from content scripts where supported and appropriate; retain credentials only as long as needed.
- Use HTTPS and send data only to the intended service. Do not introduce telemetry or third-party data collection without explicit approval and privacy review.
- Disconnecting an account must clear its relevant local credentials and state; distinguish local logout from provider-side token revocation.
- Keep actual data handling consistent with `PRIVACY.md`, the published privacy policy and Chrome Web Store disclosures.

## Development commands

Run from the repository root:

```bash
npm ci          # Install dependencies from the lockfile
npm run dev     # Start Vite development mode
npm run build   # TypeScript build and extension bundle
npm run lint    # ESLint checks
npm run preview # Vite preview (not a replacement for extension testing)
```

For browser testing, build the extension, open `chrome://extensions`, enable Developer mode and load the generated extension directory (normally `dist/`). Verify the actual output location in the build configuration. Reload the extension and affected LeetCode tabs after changes when needed.

## Validation and testing

- Run the build and lint checks after relevant changes and report their actual results.
- Test popup, content script and service worker behavior in Chrome, not only in a normal Vite browser page.
- Cover authentication cancellation, expired sessions, missing repository permissions, API failures, duplicate events, multiple tabs, worker restarts and rejected submissions when relevant. When automatic synchronization is added, verify that manual and automatic triggers for the same submission do not create duplicate writes. If versioning is approved, test distinct accepted submissions, repeated events, retries and concurrent version allocation.
- Test synchronization against an explicitly authorized test repository. Never create real GitHub commits merely to validate code without permission.
- Mock external API responses in automated tests; never use real credentials in fixtures.
- No test script is declared in the inspected package configuration. Do not claim tests passed unless they were actually executed.

## Claude Code working rules

1. Inspect relevant files and current changes before editing; preserve unrelated user work.
2. For complex tasks, outline a short implementation plan and identify important trade-offs before editing.
3. Make the smallest coherent change that solves the requested problem.
4. Ask before changing public behavior, authentication design, dependencies, permissions, repository layout or major architecture when the decision is material and unspecified.
5. Never commit, push, merge, rebase or perform destructive Git operations without explicit developer approval.
6. Do not modify global settings or install dependencies without approval.
7. After implementation, summarize changes, affected files, checks run, unresolved risks and any manual testing needed.
8. Treat the current source code as the source of truth. If these instructions conflict with the implementation, flag the discrepancy rather than silently inventing functionality.

## Project status

The following status reflects the developer's update on December 6, 2026. Verify implementation details against the local source before making changes.

| Feature | Status |
| --- | --- |
| GitHub and LeetCode authentication | Implemented, as reported by the developer. |
| Repository selection and progress dashboard | Implemented according to established project context; verify details locally. |
| Manual synchronization via a button | Implemented, as reported by the developer. |
| Automatic synchronization after an accepted submission | Planned; not yet implemented. |
| Sequential solution versioning (`000`, `001`, `002`, ...) | Proposed; design not finalized. |
| Separate backend | Undecided; no architectural commitment. |
| Support for browsers other than Google Chrome | Out of current scope. |

The next functional direction is automatic accepted-submission synchronization alongside the existing manual path. This is not authorization to begin implementing it without a task from the developer. Do not treat proposed versioning or a separate backend as approved roadmap commitments.
