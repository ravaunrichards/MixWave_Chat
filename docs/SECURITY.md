# MixWave Chat security

- Never create a second auth provider or store passwords in this module.
- Use the host-supplied Supabase client; never request service-role credentials.
- RLS is authoritative for direct-message reads, inserts, read receipts, group membership, group-message reads and group-message inserts.
- Group creation uses the existing protected `create_tikora_group_conversation` RPC; the client never inserts membership rows directly.
- Render message bodies as React text; do not inject HTML or execute rich message markup.
- Enforce the existing 2,000-character direct-message database limit in the client as a usability check, not as the security boundary.
- Contact discovery uses the existing active/unblocked profile policies.
- Realtime subscriptions are removed on unmount.
- Attachments, group chat, voice/video, encryption and moderation are not implemented by this first direct-message component and must not be represented as available.
