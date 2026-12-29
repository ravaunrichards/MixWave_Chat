# MixWave Chat

MixWave Chat is the standalone communications application and separately versioned chat module for MixWave. It reuses the existing TIKORA Supabase Auth project, messaging schema and LiveKit infrastructure. It does not create a second identity provider, database or LiveKit project.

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

The standalone Chat application is currently served at `https://mixwave-web.onrender.com/chat/` from the MixWave static deployment. A separate Render static-site service has not been provisioned; the repository remains independently buildable and can be hosted separately once its environment values, auth redirect configuration and deployment target are configured.

## Integrated use

The `MixWaveChat` component in `src/MixWaveChat.tsx` accepts the host's authenticated Supabase client and user ID. MixWave imports this repository as a nested Git submodule; TIKORA passes its existing client and session to MixWave. No second sign-in is required inside the integrated feature.

## Current functionality

- One-to-one text conversations using `public.dm_messages`.
- Group conversations, membership discovery and group creation using existing TIKORA group tables and the protected creation RPC.
- Username discovery through `public.profiles`.
- Supabase Realtime refresh and read receipts.
- Private image, video and audio attachments in direct and group messages using the existing private `tikora-media` bucket and sender/member-scoped storage policies.
- Attachment previews use authenticated metadata lookup and expiring signed URLs; the UI currently limits selected uploads to 25 MB.
- One-to-one voice and video calls using existing `tikora_calls` records and the authenticated `livekit-token` Edge Function.
- Group voice/video call UI using existing `tikora_group_calls` and `tikora_group_call_participants` records, protected call RPCs and the existing `livekit-token` Edge Function's `groupCallId` authorization path.
- Shared TIKORA sign-in in standalone and integrated contexts.
- Responsive message and call interfaces.

Automated CI passes for the current attachment and group-call code. Live multi-account/device tests, actual media upload/download, microphone/camera permissions, realtime invitation delivery and reconnect behavior still require smoke tests against authorized TIKORA accounts and devices. Communities, DJ live chat, moderation, AI features, end-to-end encryption and production abuse tooling remain on the roadmap. See [Roadmap](docs/ROADMAP.md).
