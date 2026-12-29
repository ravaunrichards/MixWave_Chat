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

## Integrated use

The `MixWaveChat` component in `src/MixWaveChat.tsx` accepts the host's authenticated Supabase client and user ID. MixWave imports this repository as a nested Git submodule; TIKORA passes its existing client and session to MixWave. No second sign-in is required inside the integrated feature.

## Current functionality

- One-to-one text conversations using `public.dm_messages`.
- Username discovery through `public.profiles`.
- Supabase Realtime refresh and read receipts.
- Shared TIKORA sign-in in standalone and integrated contexts.
- Responsive message interface.

Group messaging, attachments, voice/video, communities, moderation, AI features, end-to-end encryption and production abuse tooling are not yet implemented. See [Roadmap](docs/ROADMAP.md).
