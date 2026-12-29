# MixWave Chat

MixWave Chat is the standalone communications application and separately versioned chat module for MixWave. It reuses the existing TIKORA Supabase Auth project and messaging tables. It does not create a second identity provider, database or LiveKit project.

## Standalone development

Requirements: Node.js 20.19+ or 22.12+, npm.

```sh
npm install
cp .env.example .env
# Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY from the existing TIKORA project.
npm run dev
npm run check
npm run build
```

## Current hosted route

The standalone Chat application is currently served at `https://mixwave-web.onrender.com/chat/` from the MixWave static deployment. A separate Render static-site service could not be created because the connected Hobby workspace is at its 25-service limit; the separate repository remains independently buildable and can be moved to a separate host or service when capacity is available.

## Integrated use

The `MixWaveChat` component in `src/MixWaveChat.tsx` accepts the host's authenticated Supabase client and user ID. MixWave imports this repository as a nested Git submodule; TIKORA passes its existing client and session to MixWave. No second sign-in is required inside the integrated feature.

## Current functionality

- One-to-one text conversations using `public.dm_messages`.
- Group conversations, membership discovery and group creation using existing TIKORA group tables and the protected creation RPC.
- Username discovery through `public.profiles`.
- Supabase Realtime refresh and read receipts.
- One-to-one voice and video calls using the existing `tikora_calls` records and authenticated `livekit-token` Edge Function; no new LiveKit project or browser-side server credentials.
- Shared TIKORA sign-in in standalone and integrated contexts.
- Responsive message interface.

Group calls, attachments, communities, moderation, AI features, end-to-end encryption and production abuse tooling are not yet implemented. Direct calls require the existing TIKORA LiveKit Edge Function and provider secrets to remain healthy. See [Roadmap](docs/ROADMAP.md).
