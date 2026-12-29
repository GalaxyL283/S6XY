# SEXYSIX — Messaging + Block Blast Update

This repository contains the SEXYSIX website, existing Snake game, a new Block Blast game, Memory Wall photos, and Firebase Realtime Database integration for shared messaging and online presence.

## Block Blast

- Eight-by-eight board and three-piece batch dock.
- 29 fixed-orientation polyomino archetypes.
- Adaptive piece weighting based on board density.
- DFS lookahead to select a playable three-piece batch, with a small-piece fallback.
- Pointer/touch drag placement, ghost preview, line-clear preview, and keyboard controls.
- Row/column clearing, score bonuses, streak multipliers, all-clear bonus, particles, and generated audio.
- High score, best streak, and games played saved locally per selected member.
- The game module uses its own navy/sage/gold surface palette; the rest of SEXYSIX keeps its existing theme.

## Why your DMs were not connecting

The previous package still shipped placeholder values in `config.js`. With placeholders, the website cannot connect to a shared database, so it cannot deliver messages between different devices. Browser `localStorage` is private to one browser profile and is not a shared message server.

This update makes that state explicit: DMs and Group Chat will not claim a message was sent when Firebase is unavailable. A visible chat banner explains the reason and includes a Retry Connection button.

## One-time Firebase setup required for cross-device messaging

1. Open Firebase Console and create a project.
2. Add a Web App and copy the configuration object from Project settings.
3. In Firebase Authentication, enable the **Anonymous** sign-in provider.
4. Create a **Realtime Database** and copy its exact database URL.
5. Paste the Web App values into `S6XY-main/config.js`, replacing every `PASTE_` and `YOUR_` placeholder.
6. In Realtime Database → Rules, publish the contents of `firebase-database.rules.json`.
7. Push the updated repository to GitHub Pages and reload the site.
8. Sign in on two separate devices as two different members. The chat header should show **Live messages connected**. Send one DM each way, then test Group Chat.

Official setup references:
- Firebase Realtime Database web setup: https://firebase.google.com/docs/database/web/start
- Firebase anonymous authentication: https://firebase.google.com/docs/auth/web/anonymous-auth
- Firebase presence and disconnect handling: https://firebase.google.com/docs/database/web/offline-capabilities

## Online / offline indicators

Avatar dots are red when a member is offline and green when a live Firebase presence connection exists. The app uses Firebase's `.info/connected` and server-side `onDisconnect()` cleanup. Without Firebase setup, only same-browser presence fallback is available, so the other devices cannot be accurately shown online.

## Security note

The shared `SEXYSIX1` entry password is checked in browser-side JavaScript and is not secure authentication. Firebase anonymous auth provides a database session, not proof that a selected profile belongs to a particular friend. The included rules therefore support a trusted-group prototype; anyone who can load the public website and obtain an anonymous session may impersonate a member. Do not use this setup for sensitive conversations. Strong private membership requires individual accounts and server-enforced authorization.

## Run locally

1. Extract the ZIP.
2. Open the `S6XY-main` folder.
3. Run `start-preview.bat` on Windows, or `python -m http.server 8000`.
4. Visit `http://localhost:8000`.

## Browser-local features

Posts, likes, comments, reposts, profile edits, personal notes, Bro Code entries, image uploads, and game scores are stored in the current browser. Shared DMs, group chat, message notifications, and online presence require the Firebase setup above.
