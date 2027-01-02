# TIKORA engineering standard adoption — MixWave Chat

This repository is governed by the mandatory [TIKORA Real-World Functionality, Device Resource Integration & Zero-Dead-Feature Standard](https://github.com/ravaunrichards/Tikora/blob/main/docs/TIKORA_REAL_WORLD_FUNCTIONALITY_STANDARD.md).

## Repository-owned acceptance scope

Standalone chat application and MixWave chat module: authenticated conversations, message persistence, attachments, real-time delivery, presence, moderation and reconnect/recovery. Reuse the existing TIKORA Supabase Auth, messaging schema and LiveKit infrastructure; do not create duplicate identity or service projects.

No dead controls, fake data or simulated operational states may be presented as real. Preserve the shared TIKORA identity and service ownership. A build or deployment alone does not prove a user workflow. This repository starts in **audit-required** status. Verified status requires current commit-linked evidence for every applicable category. The release gate remains blocked until verified.
