# MixWave Chat

MixWave Chat is a separate communications module for the MixWave DJ platform. It reuses the authenticated TIKORA Supabase client and existing TIKORA messaging tables; it does not create a second auth provider, Supabase project, or messaging database.

## Current module

- Authenticated one-to-one direct messaging using `public.dm_messages`.
- Contact discovery from active, unblocked `public.profiles` rows.
- Realtime updates through the existing Supabase Realtime publication.
- Read receipts using the existing `read_at` column.
- Text-only message composition with the existing 2,000-character database limit.

The component is designed to be embedded in MixWave and receives the existing Supabase client and authenticated user ID from its host. It does not request credentials or create a new session.

## Development contract

- React and `@supabase/supabase-js` are peer dependencies supplied by the host.
- RLS remains the authorization boundary. Never bypass it with a service-role key.
- Message bodies are rendered as text; no HTML is injected.
- Attachments, group chat, voice/video, communities, moderation UI and E2EE are not claimed complete.

See [Architecture](docs/ARCHITECTURE.md), [Security](docs/SECURITY.md) and [Roadmap](docs/ROADMAP.md).
