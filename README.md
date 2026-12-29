# SEXY SIX — Midnight Regal Edition

A six-member social space. This GitHub-ready folder includes the website interface, supplied logo, group photograph, 38 Memory Wall photos, and the latest Snake/notification features.

## What's new in this build

- **Bigger logo:** enlarged entry-page, sidebar, and homepage logo placements.
- **Bigger Snake game:** the game board is 487px wide at desktop sizes (67px wider than the previous 420px board), and scales to fit smaller screens.
- **Cross-device messaging:** direct messages and the group chat use Firebase Realtime Database when configured. Both members in a DM use the same sorted conversation key, so messages sent by either person appear in one shared thread. New messages are delivered through realtime listeners.
- **Message alerts:** recipient-specific notification records sync through Firebase and update the home-screen notification count.
- **Personal Notes:** remain local to the current browser/member and are not uploaded to the shared messages database.

## Set up cross-device messages (required once)

The project uses Firebase Realtime Database for message and notification sync. A static GitHub Pages site cannot share messages between separate devices using `localStorage`; it needs a shared database service.

1. Open the [Firebase Console](https://console.firebase.google.com/) and create a project.
2. Add a **Web App** in Project settings and copy its web configuration values.
3. In **Authentication → Sign-in method**, enable **Anonymous** sign-in. The site uses this to establish an authenticated Firebase session.
4. In **Build → Realtime Database**, create a database and copy its database URL.
5. Open `config.js` and replace the placeholder values inside `FIREBASE_CONFIG` with your Web App values:
   - `apiKey`
   - `authDomain`
   - `databaseURL`
   - `projectId`
   - `appId`
6. In Realtime Database → **Rules**, paste the contents of `firebase-database.rules.json` and publish the rules.
7. Commit and push `config.js`, `index.html`, `app.js`, `styles.css`, and `firebase-database.rules.json` to GitHub Pages.
8. Open the published website on two different devices, sign in as two different members, and test a direct message in both directions. Group messages should appear for all six member profiles.

The Firebase Web App configuration is intended to be included in a browser app. Do not put service-account keys or other server secrets in `config.js`.

## Important access and privacy note

The shared `SEXYSIX1` entry password is still a browser-side convenience gate. Firebase anonymous authentication means anyone who can load the public site and complete its client-side gate can obtain an anonymous session; the included rules then permit authenticated sessions to read and write the SEXYSIX data. This is useful for a small trusted test group, but it is **not strong six-person privacy or identity verification**. Anyone who knows how the public app works could impersonate a member or access the database. Do not upload sensitive messages or photos. For real privacy, use individual accounts and server-enforced member authorization.

If Firebase is not configured, the site deliberately falls back to browser-local messages and displays a notice in chat explaining that messages are not syncing across devices. This avoids falsely suggesting that local browser storage is shared.

## Run locally

1. Extract the ZIP.
2. Open the `S6XY-main` folder.
3. On Windows, double-click `start-preview.bat`.
4. Or run `python -m http.server 8000` from this folder.
5. Open `http://localhost:8000`.
6. Select one of the six members and enter the shared entry code `SEXYSIX1`.

## Remaining local-only features

Posts, likes, comments, reposts, profile edits, uploaded/cropped photos, Memory Wall additions, Personal Notes, Bro Code entries, online indicators, and Snake best scores remain local to each browser in this edition. The Firebase integration added here synchronizes **direct/group messages and their message notifications** only.
