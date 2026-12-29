# MixWave Chat architecture

## Product boundary

MixWave Chat is an independently versioned communications module. It is embedded into MixWave but does not own authentication, profile identity or a separate Supabase project. Chat APIs and UI remain isolated from the MixWave DJ audio engine and performance timing.

## Existing TIKORA services reused

- Supabase Auth: host supplies the authenticated user ID and Supabase client.
- `public.dm_messages`: durable direct-message records, including existing media path/type fields.
- `public.dm_group_messages`: durable group-message records with the existing media path field.
- `public.profiles`: contact discovery, username and display name.
- Supabase Realtime publication: direct-message, group-message and call-state events.
- Existing RLS policies: direct/group message visibility and writes are enforced at the database boundary.
- Private `tikora-media` storage bucket: existing direct-message sender ownership and group-member/uploader policies authorize media access.
- `public.tikora_calls`: one-to-one call lifecycle.
- `public.tikora_group_calls` and `public.tikora_group_call_participants`: group-call lifecycle and participant membership.
- `start_tikora_group_call`, `respond_tikora_group_call`, `end_tikora_group_call`: existing protected group-call RPCs.
- `livekit-token` Edge Function: server-issued LiveKit credentials; its `groupCallId` path verifies participant membership and accepted status before issuing group-room access.

No database migrations are introduced by this module. Group text conversations reuse the existing TIKORA group-chat schema and protected creation RPC. Group voice/video reuses TIKORA migration 208 and its existing LiveKit token authorization path.

## Data flow

1. Host passes its authenticated Supabase client and user ID.
2. Chat reads only messages visible through the current user's RLS policies.
3. Peer profiles are resolved through the existing profiles table.
4. New messages are inserted with the current user as sender; database policy checks enforce sender identity, privacy and account state.
5. Realtime changes refresh conversation, group-message and call state.
6. Attachments upload to sender-scoped paths in the private shared media bucket; a message row references the object, and viewers obtain expiring signed URLs only when the storage and message RLS policies authorize access.
7. Call initiation/response/termination use protected TIKORA RPCs; the browser requests a short-lived LiveKit token only after the backend verifies membership and call state.
8. LiveKit carries voice/video media; durable message and membership history remains in PostgreSQL.

## Performance isolation

Communication events, DJ performance timing and media/catalog state are separate domains. Chat delivery, realtime reconnects or call failures must not pause, reset or corrupt local DJ playback. Do not use chat event order or ordinary WebSocket delivery as a beat clock.

## Future services

Communities, moderation, DJ live chat, song requests, multi-DJ collaboration and notification delivery require their own inspected authorization and event contracts before implementation. The integrated module must continue to reuse TIKORA identity and shared infrastructure.
