# MixWave Chat security

- Never create a second auth provider or store passwords in this module.
- Use the host-supplied Supabase client; never request service-role credentials.
- RLS is authoritative for direct-message reads, inserts, read receipts, group membership, group-message reads and group-message inserts.
- Group creation uses the existing protected `create_tikora_group_conversation` RPC; the client never inserts membership rows directly.
- Direct attachments use the existing sender-owned `messages/{userId}/...` path contract; group attachments use `group-messages/{conversationId}/{userId}/...`. Existing storage RLS controls upload, download and deletion.
- The `tikora-media` bucket is private. Chat does not use public object URLs; it requests signed URLs only after authenticated metadata and storage access checks.
- The client currently rejects files over 25 MB and only accepts MIME types already allowed by the shared bucket. This is a client-side usability guard, not a server-side Chat-specific size boundary; the bucket's global limit is larger and the existing shared upload policies do not impose a per-Chat size limit.
- Group-call initiation, invitation response, participant leave and host termination use existing authenticated TIKORA RPCs.
- The `livekit-token` Edge Function validates the authenticated user, group-call membership and accepted call state before issuing a short-lived room token. LiveKit API secrets remain server-side.
- Render message bodies as React text; do not inject HTML or execute rich message markup.
- Enforce the existing 2,000-character direct-message database limit in the client as a usability check, not as the security boundary.
- Contact discovery uses the existing active/unblocked profile policies.
- Realtime subscriptions are removed on unmount.
- Encrypted transport is not end-to-end encryption. Do not claim E2EE until a vetted protocol covers key management, devices, group membership changes, attachments, backups and recovery.
- Moderation workflows, abuse prevention, comprehensive rate limiting, production audit tooling and security integration tests remain incomplete and must not be represented as finished.
