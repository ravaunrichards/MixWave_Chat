# MixWave Chat roadmap

## Implemented
- [x] Separate Chat repository and reusable React component.
- [x] Reuse authenticated TIKORA Supabase client and existing profiles/messages tables.
- [x] One-to-one text messages, realtime refresh and read receipts.
- [x] RLS-backed message access and send authorization.

## Remaining
- [x] Group conversations and membership management using existing group-chat tables and protected creation RPC.
- [ ] Conversation search, pinned chats, reactions, threads and edit/delete controls.
- [ ] Private attachments, media previews and voice messages.
- [ ] Voice/video rooms and screen sharing using existing LiveKit.
- [ ] DJ live chat, song requests and multi-DJ collaboration.
- [ ] Communities, channels, roles, moderation and reporting.
- [ ] Notifications, presence, blocking UX and privacy controls.
- [ ] Accessibility, load, reconnection and security integration tests.
