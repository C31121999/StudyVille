# StudyVille

A shared study room where friends focus together, set one goal per session, and grow a little town with every finished goal.

## What works

- Create an account and sign in with an HTTP-only session cookie; passwords are hashed with bcrypt.
- Create rooms and invite friends with an eight-character code.
- Share a 25-minute focus / 5-minute break timer. The server stores its end time and broadcasts room changes over Socket.IO, so a refresh or late joiner gets the current state.
- Save one goal per person for each focus cycle and mark it finished or unfinished during the break.
- Add one emoji building to the room town for each finished goal.
- Let room owners invite supervisors with a separate, revocable link that expires after seven days. Supervisors can observe the timer and completed goals but cannot control study sessions.
- Let members add notes and files of any type (up to 25 MB per file) to completed goals. Members and supervisors can exchange feedback on the goal. Files download as attachments and are not rendered by the app.
- Edit your display name and profile picture from the account button. PNG, JPEG, and WebP pictures up to 5 MB are stored privately and shown only to you and people who share a room with you.
- Switch between the classic town map and a live animated landscape with moving clouds, hills, paths, and the room's buildings. The town shifts subtly between focus and break, and gets seasonal details.
- Unlock town decorations as the room completes goals: a flower garden at 3 buildings, stepping stones at 6, lanterns at 10, and a fountain at 15. Unlocks are shared by the room and have no streaks or rankings.
- Keep focus time quieter with a compact room view; presence stays to small avatars and the town returns during breaks.
- Use gentle live presence (here, focusing, on break, or away) with no chat or leaderboard.
- Choose meadow, lavender, warm sand, ocean blue, sky blue, rose, or citrus themes; optionally enable audible, soft generated rain during focus, building reveals, and reduced motion. Enabling rain in the settings also grants the browser's audio permission; sound is off by default.
- Celebrate shared town milestones every five buildings, without streak pressure or rankings.

## Run locally

Requirements: Node.js 22.12+ and a running MongoDB instance (local or hosted).

1. Copy `.env.example` to `.env`.
2. Set `MONGODB_URI` and replace `JWT_SECRET` with a random value of at least 32 characters.
3. Install packages and start the API and web app:

   ```sh
   npm install
   npm run dev
   ```

The Vite app runs at `http://localhost:5173` and proxies API and Socket.IO traffic to the Express server at `http://localhost:3001`.

Evidence and profile pictures are stored privately on the server filesystem in `server/data/evidence` and `server/data/avatars` by default, outside the public web root. Set `EVIDENCE_STORAGE_DIR` or `AVATAR_STORAGE_DIR` to use another private, persistent directory. Back up these directories along with MongoDB. For production, use a persistent volume with access controls; evidence downloads and profile pictures require authorization. The app does not scan evidence file contents, so users should only open files they trust.

Create a production frontend with `npm run build`. In production, set `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, and `PORT`; the Express server serves the built app and API from the same origin.

Run the focused timer-state tests with `npm test`.
