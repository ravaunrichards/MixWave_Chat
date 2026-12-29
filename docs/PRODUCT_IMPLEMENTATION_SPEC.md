# MixWave Chat — Product & Technical Implementation Specification

**Status:** Implementation blueprint  
**Product:** MixWave Chat  
**Repository:** `ravaunrichards/MixWave_Chat`  
**Host products:** MixWave and TIKORA  
**Last reviewed:** 2026-12-29

## 1. Purpose and product boundary

MixWave Chat is a standalone-capable communications product and a separately versioned module embedded in MixWave. It combines persistent messaging, social/community communication, creator and DJ live chat, voice/video communication, and DJ collaboration.

It is not a replacement for the MixWave DJ application or its audio engine. Chat communication, voice/video media, and DJ performance synchronization are separate systems with explicit contracts.

### Protected repositories and responsibilities

| Repository | Responsibility | Change boundary |
|---|---|---|
| `MixWave_Chat` | Chat application, reusable module, Chat APIs and Chat-specific tests/docs | Primary implementation target |
| `MixWave` | DJ performance application and Chat host integration | Only the minimal, reviewed Chat integration/submodule pointer may be changed when required; do not modify DJ engine/workspace |
| `MixWave_Files` | Reference and resource material | Read-only for this project unless explicitly authorized |
| `Tikora` | Identity, existing Supabase project, LiveKit project, administration and shared platform services | Reuse existing contracts; do not create competing infrastructure |

**Hard protection rule:** Never rebuild, reorganize, replace, rename, or alter the existing MixWave DJ engine, decks, controls, audio routing, music library, skins, plug-ins, device mappings, credentials, environment configuration, or working integrations as part of Chat work. Do not introduce Chat dependencies into the real-time playback path. Keep Chat isolated behind a module/API boundary.

## 2. Verified repository baseline

The following were verified in the repository on 2026-12-29:

- React 19, TypeScript, Vite and Supabase JS; Node requirement is >=20.19.
- Reusable `src/MixWaveChat.tsx` component accepts a host-provided authenticated Supabase client and user ID.
- Direct messaging uses existing `public.dm_messages` and `public.profiles` records.
- Group conversations use existing TIKORA group-chat tables and a protected group-creation RPC.
- Supabase Realtime is used to refresh messages and call records.
- One-to-one audio/video call UI exists in `src/CallPanel.tsx`, using `tikora_calls`, existing call RPCs, the existing `livekit-token` Edge Function and the existing LiveKit project.
- Standalone app uses the existing TIKORA Supabase URL and publishable key; integrated use receives the host's authenticated client.
- Existing CI runs dependency installation, npm audit, TypeScript checking and production build.
- README reports the standalone route at `https://mixwave-web.onrender.com/chat/`. A separate Render static service was blocked by the connected Hobby workspace's 25-service limit.
- The MixWave host imports Chat as a separately versioned submodule/component.

### Baseline documentation discrepancy to resolve

The README describes working group messaging and one-to-one audio/video calling. The current roadmap and security/architecture documents do not consistently reflect those capabilities. The first implementation task must reconcile documentation against source, database policies/RPCs, Edge Function availability and tests. Do not mark a capability implemented solely because a UI component exists.

### Known remaining work

Group voice/video call UI is now implemented against TIKORA's existing group-call schema, protected RPCs and authenticated `livekit-token` groupCallId path; live multi-account/device, permission, invitation and reconnect smoke tests remain pending. Other incomplete areas include attachment upload/download and private media policies; communities/channels/roles; DJ live chat; song requests; multi-DJ collaboration; reactions/threads/edit/delete/pinning/search; notification delivery; presence and privacy controls; moderation/reporting; AI/transcription/translation; premium gifts/stickers; administrator tooling; accessibility; load/reconnection/security tests; and full host integration verification.

These are backlog candidates, not claims that the systems exist.

## 3. Product experience and navigation

Use a coherent responsive product shell with desktop, tablet and mobile navigation. Proposed primary areas:

1. Home / Activity
2. Messages
3. Contacts
4. Communities
5. Live DJ Chat
6. Voice Rooms
7. Video Meetings
8. DJ Collaboration
9. Song Requests
10. Media Library
11. Notifications
12. Settings

Provide a collapsible navigation rail, conversation list, active content panel and optional context panel on wide screens. Mobile layouts should use focused full-page views rather than squeezing the desktop three-column layout onto a phone.

### Visual system

- Premium dark theme first, with accessible light theme.
- Consistent design tokens, typography, spacing, motion and iconography.
- Glass/blur effects used sparingly; preserve contrast and legibility.
- Original MixWave visual assets only; audit licenses for third-party references.
- Three.js only for optional decorative/immersive surfaces, never as a dependency for basic messaging.
- Respect reduced-motion, keyboard navigation, screen readers, focus visibility and low-powered Android devices.
- Do not let 3D effects or animated backgrounds block message composition or call controls.

## 4. Functional scope

### A. Universal messaging
Direct and group conversations, durable text, replies/threads, edit/delete policy, reactions, forwarding, mentions, delivery/read states, pinned messages, archive, disappearing-message policy, conversation search and cursor pagination.

### B. Social and communities
Contacts/friends, invitations, public/private communities, channels, membership, roles, permissions, announcements, events, moderation and community discovery.

### C. DJ live chat
Session-linked audience chat, live comments/reactions, requests, shout-outs, polls, slow mode, subscriber/role-gated chat, announcements and moderator actions. Live chat must be bound to an authorized live session and must not become the transport for the DJ audio stream.

### D. Voice and video
One-to-one and group voice/video, device selection, mute/camera controls, screen sharing, participant layouts, invitations, host/guest permissions, network quality and consent-aware recording. Use the existing TIKORA LiveKit project and server-issued tokens. Do not create another LiveKit project for integrated operation.

### E. DJ collaboration
Private collaboration rooms, host/co-host/guest DJ/producer/voice-only/audience roles, invitations, request-to-perform, handover approvals, shared playlists/metadata, voice comms, session events and authorized recording. Define clear room ownership and recovery if a host disconnects.

**Three separate timing domains are mandatory:**
- Communication events: chat, presence, voice/video room state.
- Performance timing: deck/playback clock, BPM, beat position, handover and audio synchronization.
- Media/catalog state: track metadata, playlists and file references.

Do not use ordinary chat delivery or WebSocket message order as a beat clock. A Chat outage or reconnect must never pause, reset or corrupt local DJ playback.

### F. Media and song requests
Private uploads, signed downloads, file type/size validation, progress, metadata, audio previews/waveforms where feasible, timestamped review comments and request queues with DJ approval/rejection/priority/status.

### G. AI, notifications and personalization
Optional transcription, translation, conversation summaries, search assistance and moderation suggestions. Human moderators retain final authority. Notifications must support user preferences, deduplication, retry and delivery status. Themes, wallpapers, sounds and stickers use versioned asset packs and accessible defaults.

### H. Administration and monetization
Role-scoped administrator console for users, reports, communities, public rooms, storage, system health, audit logs and entitlements. Owner/admin/moderator/support permissions must be server-enforced. Reuse TIKORA's existing Merchant & Payments architecture and entitlement model when integrated; do not create a competing checkout or duplicate merchant registry.

## 5. Technical architecture

### Frontend and module packaging
- React + TypeScript; retain the current Vite setup unless a measured requirement justifies change.
- Export a reusable Chat component and typed integration contract.
- Standalone entry point may authenticate against the existing TIKORA Supabase project.
- Integrated entry point receives the host's Supabase client, canonical user ID/profile and host navigation context.
- Avoid embedding secrets or transferring privileged tokens to the browser.
- Keep the package independently versioned and the MixWave submodule pointer deliberately updated only after validation.

### Identity and session model
- TIKORA remains the identity authority for integrated users.
- Use the host-provided authenticated client/session; do not ask an already signed-in TIKORA user to log in again inside the integrated module.
- Sign-out and session revocation must follow the host's established auth lifecycle.
- Browser storage is origin-scoped: sharing credentials does not automatically share a browser session between standalone and TIKORA origins. Do not promise cross-origin SSO unless a secure, tested handoff is implemented.
- Standalone may use the same TIKORA identity provider but must have environment-specific public configuration. Never copy production secrets into Git.

### Data and backend
- PostgreSQL is authoritative for durable messages, memberships, requests, moderation records and audit history.
- Reuse existing TIKORA schema, RPCs, RLS policies and Edge Functions after inspecting their definitions and behavior.
- Do not create duplicate tables, parallel profile records, a second identity store or conflicting migrations.
- Add migrations only when a real schema gap is proven. Use numbered, idempotent, reviewed migrations and explicit rollback/forward-repair notes.
- Use transactions for critical writes and an outbox/durable event pattern where a committed database mutation must reliably produce an event.
- Use cursor pagination and appropriate indexes; avoid loading unbounded message history.

### Realtime and media
- Supabase Realtime may serve suitable database change notifications and low-volume presence.
- Add a dedicated WebSocket gateway only when measured scale or product requirements justify its operational cost; do not add infrastructure speculatively.
- LiveKit handles voice/video and screen media. Tokens are generated server-side by the existing authorized function/service.
- Keep important chat history out of ephemeral LiveKit data channels.
- Store media in private storage with RLS, short-lived signed URLs, content validation, quotas and deletion/retention policy.
- Background jobs/Redis are optional future scaling components, not prerequisites for the current product. Introduce them only with a documented workload, owner, monitoring and cost plan.

### API and event contracts
Use versioned contracts for modules and services. Candidate API groups: profiles, conversations, messages, attachments, communities, channels, voice, meetings, live-chat, collaborations, song-requests, notifications, moderation and admin.

Candidate event names: `message.created`, `message.updated`, `message.deleted`, `message.read`, `conversation.updated`, `user.presence_changed`, `user.typing`, `reaction.added`, `room.participant_joined`, `room.participant_left`, `dj.session_started`, `dj.session_ended`, `dj.handover_requested`, `song_request.created`, `song_request.approved`.

Every event contract must specify schema version, actor, target, authorization, persistence/delivery semantics, idempotency key and retry behavior. Do not publish private message bodies to broad channels.

## 6. Data model domains

Map these logical domains onto the actual existing TIKORA schema before proposing changes:

- Identity/profile references
- Conversations and memberships
- Messages, attachments, reactions, threads and receipts
- Contacts, blocks and presence preferences
- Communities, channels, roles and membership
- Voice/video call and room metadata
- DJ sessions, collaboration participants and handovers
- Song requests and queue history
- Notifications and delivery attempts
- Reports, moderation actions and audit records
- User settings, subscriptions and entitlements

Use UUIDs where consistent with the host schema, foreign keys, indexes, retention rules, soft deletion only where justified, and RLS for every user-scoped table. The authenticated user ID must come from verified server/session context, never a client-supplied sender field trusted without policy enforcement.

## 7. Security and privacy requirements

- RLS is mandatory and tested for every user-owned table.
- Server-side authorization is mandatory for admin, moderator, room host, paid entitlements and privileged RPCs.
- No service-role key, LiveKit API secret or private provider credential in frontend bundles, source control, logs or client-readable configuration.
- Validate uploads by size, type, ownership and content policy; use private buckets and short-lived signed URLs.
- Rate-limit message sending, invitations, search, requests, reactions, call creation and report submission.
- Protect against spam, enumeration, IDOR, XSS, CSRF where applicable, replay, duplicate event handling and abusive room joins.
- Provide block/report flows, moderator audit trails and account/session revocation.
- Recording requires clear participant notice and consent as required by applicable law and product policy.
- Do not claim end-to-end encryption unless a vetted protocol is implemented across key management, devices, backups, group membership changes, attachments and recovery. Transport encryption alone is not E2EE.
- Define retention, export, deletion and backup behavior before launch.

## 8. Deployment and operations

Current verified constraint: the connected Render Hobby workspace reached its 25-service limit when a separate Chat service was attempted. The current Chat route is served through the existing MixWave web deployment. Do not create additional Render services blindly or claim a separate deployment exists.

Maintain independent build/release/versioning for `MixWave_Chat`; integrate it into `MixWave` through the existing submodule/component contract. Reuse existing Supabase and LiveKit projects for integrated operation. Standalone hosting can be moved to an available service/host when capacity and environment configuration are confirmed.

Required operational visibility: build/deploy status, API/Realtime errors, message delivery failures, call connection failures, LiveKit quality, storage usage, rate-limit events and privileged administrative actions. Never log message secrets, access tokens or private media URLs.

## 9. Delivery phases and acceptance gates

### Phase 0 — Discovery and baseline correction
Inspect all relevant repositories, current branch/commit, submodule SHA, migrations, RLS, RPCs, Edge Functions, Render services, CI and tests. Reconcile docs with implementation. Produce an inventory and risk register. No feature changes before this is complete.

**Gate:** Every existing feature and integration is classified as verified-working, present-but-unverified, incomplete, broken or absent. No destructive changes.

### Phase 1 — Reliability and integration contracts
Harden current direct/group messaging and one-to-one calls; fix reconnection, duplicate delivery, cleanup, errors, access checks and lifecycle handling. Define typed standalone/embedded props and host navigation contract.

**Gate:** Existing flows pass automated tests and manual two-account/two-device smoke tests; host integration uses the canonical identity and profile.

### Phase 2 — Core messaging completion
Threads, edit/delete policy, reactions, pinning, search, pagination, attachments and private media.

**Gate:** RLS and file access tests prove users cannot read or mutate another user's data; reconnection restores missed history.

### Phase 3 — Social and communities
Contacts, blocks, communities, channels, roles, invites, events and moderation.

**Gate:** Role matrix and unauthorized access tests pass.

### Phase 4 — Voice/video expansion
Group rooms, screen share, device selection, network recovery, room moderation and recording consent using existing LiveKit.

**Gate:** Multiple authenticated devices can join, publish/subscribe, reconnect and leave cleanly; token and room access tests pass.

### Phase 5 — DJ live communication
Session-bound live chat, audience reactions, song requests, polls, announcements and moderator tools.

**Gate:** Live chat is authorized to its session and does not couple to the audio engine.

### Phase 6 — DJ collaboration
Collaboration rooms, roles, handovers, producer/voice guests, shared metadata and robust host disconnect recovery.

**Gate:** Performance timing is isolated from chat; failure injection proves chat disconnect cannot interrupt local playback.

### Phase 7 — Notifications, media and AI
Reliable notifications, media review, transcription/translation/summaries and opt-in AI assistance.

**Gate:** Consent, privacy, retention and human moderation controls are tested.

### Phase 8 — Premium experience and accessibility
Themes, original stickers/gifts, polished responsive layouts, motion preferences, keyboard/screen-reader support and Android performance.

**Gate:** Accessibility and representative low-powered mobile performance checks pass.

### Phase 9 — Administration and monetization
Scoped admin tools, analytics, audit logs, entitlements and existing TIKORA payment integration.

**Gate:** Server-side role and entitlement tests pass; no duplicate payment stack.

### Phase 10 — Release and operational verification
Update MixWave submodule pointer only after Chat release is tested; verify standalone and integrated routes, CI, deployments, security, monitoring and recovery.

**Gate:** All acceptance tests pass; production smoke tests are recorded; unresolved blockers are explicit.

## 10. Quality gates and measurable targets

Set and document targets before load testing; do not invent performance results. At minimum measure:
- Message write-to-visible latency (p50/p95/p99).
- Reconnect recovery time and missing/duplicate message rate.
- Voice/video connection success, join time, packet loss/jitter and recovery.
- Upload/download throughput and authorization failures.
- API error rate, availability and recovery objectives.
- Database query latency and RLS policy performance.
- Concurrent users, conversations and room participants.

Automate tests for ordering, duplicate delivery, concurrent sends, pagination boundaries, membership changes, reconnects, rate limits, unauthorized access, token expiry, simultaneous call actions, room capacity, migration rollback/repair and host logout.

A green TypeScript/build pipeline is necessary but not sufficient for production acceptance.

## 11. Definition of done

A feature is done only when source, database/security policy, UI states, loading/error/empty states, accessibility, tests, documentation, observability and deployment behavior are all addressed. Report exact commit/PR, checks, tested flows and outstanding blockers. Never claim production-ready, deployed, synchronized, secure or fully functional without corresponding evidence.
