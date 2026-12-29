# MixWave Chat architecture

## Product boundary

MixWave Chat is an independently versioned communications module. It is embedded into MixWave but does not own authentication, profile identity or a separate Supabase project.

## Existing TIKORA services reused

- Supabase Auth: host supplies the authenticated user ID and Supabase client.
- `public.dm_messages`: durable direct-message records.
- `public.profiles`: contact discovery, username and display name.
- Supabase Realtime publication: direct-message insert/update events.
- Existing RLS policies: only conversation participants can read messages; sender identity and send permissions are enforced by database policies.

No database migrations are introduced by this module. It implements one-to-one text messaging and group text conversations using the existing TIKORA schema. Group creation calls the SECURITY DEFINER `public.create_tikora_group_conversation` RPC; group membership and message reads/writes remain controlled by existing RLS policies.

## Data flow

1. Host passes its authenticated Supabase client and user ID.
2. Chat reads only messages visible through the current user's RLS policies.
3. Peer profiles are resolved through the existing profiles table.
4. New messages are inserted with the current user as sender; database policy checks block and account state.
5. Realtime changes refresh the conversation list and active thread.
6. Recipient read timestamps use the existing `read_at` column.

## Future services

Group chat can reuse the existing `dm_group_conversations`, `dm_group_conversation_members` and `dm_group_messages` tables after their creation workflow and authorization RPCs are validated. Voice/video should use the existing LiveKit project and server-issued room tokens. Attachments should use existing private storage policies and signed URLs.
