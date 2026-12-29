# MixWave Chat roadmap

## Implemented in source (automated CI passed; live verification pending where noted)

- [x] Separate Chat repository and reusable React component.
- [x] Reuse authenticated TIKORA Supabase client and existing profiles/messages tables.
- [x] One-to-one text messages, realtime refresh and read receipts.
- [x] RLS-backed message access and send authorization.
- [x] Group conversations and membership management using existing group-chat tables and protected creation RPC.
- [x] Private image, video and audio attachments in direct and group messages, using existing TIKORA storage buckets, ownership/member policies and expiring signed URLs.
- [x] One-to-one voice/video calling using existing TIKORA call records and the authenticated LiveKit token function.
- [x] Group voice/video call UI using existing TIKORA group-call tables, protected RPCs and the existing LiveKit token function.

## Remaining

- [x] Automated unit tests for attachment MIME types, the 25 MB client boundary and sender/member-scoped object paths.
- [ ] Live attachment upload/download tests with two authorized accounts; validate signed URL expiry, membership revocation and blocked-account behavior.
- [ ] Live multi-account/device group-call smoke tests, microphone/camera permission tests, reconnect tests and failure recovery.
- [ ] Server-enforced per-attachment size limits: current UI caps files at 25 MB, while the shared TIKORA media bucket has a larger global limit and existing storage policies do not impose a separate Chat-specific cap.
- [ ] Conversation search, pinned chats, reactions, threads and edit/delete controls.
- [ ] Screen sharing, device selection, group-room quality/reconnection controls and call history.
- [ ] DJ live chat, song requests and multi-DJ collaboration.
- [ ] Communities, channels, roles, moderation and reporting.
- [ ] Notifications, presence, blocking UX and privacy controls.
- [ ] AI features, accessibility, load testing and broader security integration tests.
- [ ] Production abuse tooling, admin console and entitlement integration.
- [ ] End-to-end encryption only after a vetted end-to-end protocol and key-management design is implemented; encrypted transport alone is not E2EE.
