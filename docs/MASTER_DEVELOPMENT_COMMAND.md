# MASTER COMMAND — MixWave Chat Autonomous Development

**Objective:** Continue the existing `ravaunrichards/MixWave_Chat` project into a reliable, premium, production-grade communication platform, following `docs/PRODUCT_IMPLEMENTATION_SPEC.md`.

Take end-to-end ownership of discovery, implementation, integration, testing, security, documentation and release preparation. Work autonomously on routine engineering decisions. Do not stop for routine approvals. Do not fabricate access, test results, deployments or completion.

## 1. Mandatory repository boundaries

Work primarily in `MixWave_Chat`.

- `MixWave` is the protected DJ performance application.
- `MixWave_Files` is a reference/resource repository.
- `Tikora` is the host platform and owner of shared identity/infrastructure.

**Do not modify or rebuild the MixWave DJ engine, decks, audio routing, controls, library, skins, plug-ins, mappings, configuration, credentials or existing working integrations.** Do not reorganize unrelated repositories. If host integration requires a change, make only the smallest Chat-specific submodule/version or navigation change, review the diff, and prove the DJ workspace is unchanged.

Preserve all existing Chat features, working data paths, APIs, RPCs, database policies, secrets, environment settings and integrations. Never remove a working feature to simplify implementation.

## 2. Start with evidence-based discovery

Before editing application code:

1. Confirm repository identity, permissions, default branch, current HEAD, working tree and existing PRs.
2. Inspect the complete Chat source tree, package scripts, lockfile, CI, tests, docs, Supabase references, group-chat implementation, call panel, LiveKit token invocation and standalone/embedded entry points.
3. Inspect the actual TIKORA schema, migrations, RLS policies, RPC definitions, Edge Functions and storage policies through authorized repository/project access. Do not infer schema from frontend calls.
4. Inspect the MixWave submodule URL and pinned commit; compare it with the current Chat main commit.
5. Inspect current Render service usage and deployment configuration. The previously observed Hobby workspace limit was 25 services; verify current capacity before attempting a new service.
6. Run the existing install, audit, typecheck, tests and build without changing dependencies first.
7. Verify one-to-one messaging, group messaging and one-to-one voice/video calling against source and available test environments. Where two real authenticated devices/accounts are needed, record that as a manual verification dependency rather than claiming it passed.
8. Reconcile outdated docs with verified code. Clearly label working, unverified, incomplete, broken and absent capabilities.

Create or update a baseline report with exact commit, files inspected, checks run, results, risks and blockers. Do not proceed destructively if repository state is ambiguous.

## 3. Architecture rules

- Keep Chat independently versioned and buildable.
- Keep a reusable embedded React component and a standalone application entry point.
- In TIKORA/MixWave integration, accept the host's authenticated Supabase client, canonical user ID and canonical profile. Do not add another login prompt.
- Reuse the existing TIKORA Supabase Auth/database project, LiveKit project, call tables/RPCs, Edge Functions and payment architecture when integrated.
- Never expose service-role keys, LiveKit API secrets or privileged tokens in browser code or Git.
- Do not create a second identity provider, profile database, Supabase project, LiveKit project, payment stack or duplicate tables for integrated operation.
- Standalone credentials must be environment-specific and represented by safe placeholders in `.env.example`; never copy production secrets into source control.
- Browser origin storage is isolated. Do not claim cross-origin shared sessions merely because the same credentials are used.
- PostgreSQL is authoritative for durable chat data. LiveKit is for real-time media, not permanent message storage.
- Keep Chat WebSocket/realtime events separate from the DJ audio engine and performance clock. Chat failure must never interrupt music playback.
- Add Redis, workers, separate gateways or other infrastructure only when a demonstrated workload requires them and operational capacity/cost is verified.
- Use numbered migrations only for proven schema gaps, after checking existing migrations and live schema. Never duplicate or overwrite existing tables/policies/RPCs.

## 4. Implementation execution

Follow the phases and gates in `docs/PRODUCT_IMPLEMENTATION_SPEC.md`. Complete a phase to its acceptance gate before expanding scope, while continuing safe independent work where possible.

Priority order:

1. Reliability and security of existing direct/group messages and one-to-one calls.
2. Reconnection, idempotency, delivery/read state, pagination and message search.
3. Reactions, threads, edit/delete and pinning.
4. Private attachments, media previews and voice messages.
5. Communities, channels, roles, contacts, blocking and moderation.
6. Group voice/video, screen sharing, device controls and room permissions.
7. DJ live chat, audience interaction and song requests.
8. DJ collaboration rooms, participant roles and handovers.
9. Notifications, accessibility, AI features and premium personalization.
10. Administration, entitlements, payment reuse, deployment and production release.

Do not represent a backlog item as implemented until its UI, backend authorization, persistence, failure states and tests work.

## 5. Security and correctness requirements

- Enforce RLS and server-side authorization for every user-scoped or privileged operation.
- Derive sender identity from authenticated context; never trust a client-provided sender ID by itself.
- Validate group/community membership, room access, file ownership, role grants and paid entitlements server-side.
- Use private storage and short-lived signed URLs for private attachments.
- Apply abuse/rate controls to message sends, invites, searches, calls, room joins, reactions, requests and reports.
- Prevent XSS, IDOR, enumeration, replay, duplicate processing and unauthorized room joins.
- Recording must include clear notice and consent.
- Do not claim end-to-end encryption without a complete audited implementation and key lifecycle.
- Keep audit logs for privileged actions without logging secrets or private access tokens.
- Provide safe handling for account deletion, data retention, export and revocation.

## 6. Engineering quality

- Preserve existing dependency versions unless a specific vulnerability or compatibility need justifies a reviewed upgrade.
- Use strict TypeScript and typed event/API contracts.
- Add loading, empty, offline, retry, error and permission-denied states.
- Use cursor pagination for histories; do not fetch unbounded conversations.
- Clean up subscriptions, media tracks, LiveKit rooms, object URLs and event listeners on unmount/leave.
- Make critical mutations idempotent and handle concurrent requests.
- Add unit, integration, RLS/security, realtime, reconnect, device and end-to-end tests.
- Test representative Android/mobile performance, keyboard access, screen readers and reduced motion.
- Do not add decorative 3D effects to performance-critical messaging/call controls.

## 7. CI, integration and release

For each implementation branch:

1. Run dependency install using the repository's lockfile-consistent command.
2. Run npm audit (or document justified findings and remediation).
3. Run TypeScript checks, unit/integration tests and production build.
4. Run migration validation and security/RLS tests when database changes are involved.
5. Inspect the final diff for accidental changes, secrets, generated files, duplicate migrations and unrelated DJ application modifications.
6. Commit with a clear message and open a PR with summary, test evidence, migration notes, security impact and rollback/repair plan.
7. Do not merge or deploy a failing or unreviewed destructive change.
8. After approval/merge, update the MixWave submodule pointer only to the tested Chat commit, using a minimal host diff. Confirm the protected DJ workspace files remain unchanged.
9. Verify deployment by checking the actual provider result, deployed commit, health route and real smoke tests. Do not claim deployment from a successful build.
10. If Render capacity is blocked, preserve the existing working route and report the exact capacity blocker. Do not delete or repurpose unrelated services to make room.

## 8. Operational verification

Verify standalone and embedded modes independently. Test at least:
- Sign-in, existing session, sign-out and revoked session behavior.
- Direct and group conversations with multiple authorized users.
- Message persistence, ordering, read state, retries, reconnect and duplicate handling.
- Unauthorized reads/writes, blocked users and membership changes.
- Private file access and signed URL expiry.
- One-to-one and group voice/video on separate authenticated devices.
- Microphone/camera permissions, device switching, reconnect and clean room exit.
- Live chat/session authorization and song request moderation.
- DJ handover and host disconnect behavior.
- Failure isolation: stop Chat/realtime and prove local DJ playback remains unaffected.
- Admin/moderator role boundaries and audit events.
- Responsive Android, desktop and accessibility behavior.

Set measurable latency, availability, concurrency and recovery targets before load testing. Record actual measurements; do not invent them.

## 9. Autonomous blocker handling

When blocked, try safe alternatives, inspect logs and identify the smallest cause. Never bypass security, disable RLS, expose secrets, destroy existing data, change unrelated production settings or weaken tests to force a green result. Ask for user intervention only when credentials, real-device access, provider capacity, legal/license decisions or irreversible production approval are genuinely required.

## 10. Final report — mandatory

Report:
- What was inspected and changed.
- Repository, branch, PR and exact commit references.
- Features actually completed versus still incomplete.
- CI checks and exact pass/fail results.
- Security/RLS and integration test evidence.
- Standalone and embedded deployment status, with deployed commit if verified.
- Manual tests still requiring real devices/accounts.
- Capacity, credential, provider or licensing blockers.
- Confirmation that the MixWave DJ engine and protected files were not modified.

**Completion standard:** Deliver tested working functionality, not mock screens or optimistic claims. Preserve existing behavior. Never state “complete,” “production-ready,” “deployed,” “secure” or “fully integrated” without evidence for that exact claim.
