# Octoland

Octoland is a school-world game for ages 12–18. Players choose their class before entering, navigate a multi-floor school, use the stairs and corridors to reach their classroom, and explore it without walking through classmates or furniture.

## Project layout

```text
.
├── index.html                    # Standalone Three.js prototype; not the production app
├── apps/
│   ├── web/                       # React + TypeScript + Vite frontend
│   │   └── src/
│   │       ├── features/          # School scene and API status
│   │       └── App.tsx            # Frontend composition
│   └── server/                    # Node.js + TypeScript HTTP API
│       └── src/
├── packages/
│   └── contracts/                 # Types shared between frontend and server
└── supabase/
    └── migrations/                # Database schema and Row Level Security policies
```

### Main game

- `apps/web` is the main game entry point. Players choose a class from grades 7–12 and an avatar before entering the pixel-art school. The playable school has an entrance lobby, corridors, stairs, three upper floors, and a selected classroom. Use WASD/arrow keys or the on-screen controls to move; press E near a door or staircase to interact. Walls, furniture, classmates, and the teacher block player movement.
- The React app includes student/teacher account demo screens. Student signup and login use an `OL` plus 3-digit code (for example `OL435`). Accounts and the active session are currently stored in browser `localStorage`; they are not server-authenticated. The app clearly labels this mode as demo and does not claim real account security.
- The React app includes quest and classmates screens. Those screens currently use local in-browser state; there is no account-backed progress, live multiplayer, or delivered chat yet. Open text chat and public room discovery remain off.
- The root `index.html`, served by `npm run dev:prototype`, is a separate legacy visual prototype. Use `npm run dev` for the main game.
- `apps/server` is a separate API process with a health endpoint. Its response explicitly marks the database and multiplayer services as not configured.
- The profile migration is a starting point for private, owner-only avatar/profile data. It has not been applied to a Supabase project.
- Server-authenticated accounts, persisted profiles, and multiplayer are **not implemented yet**. The current browser-demo account flow must not be treated as secure authentication or as a source of authoritative identity.

## Stack and boundaries

| Component | Technology | Responsibility |
| --- | --- | --- |
| Web client | React, TypeScript, Vite | Screens, avatar creator, input and game presentation. |
| Main game | React, TypeScript, Canvas 2D | Pixel-art school, movement, collision, and local interactions; no 3D engine dependency. |
| Legacy visual prototype | Three.js from CDN in root `index.html` | Separate reference; not part of the main game. |
| UI state | Zustand | Local avatar, settings, and quest state as those features are built. |
| API | Node.js, TypeScript, Express | Validated HTTP endpoints and application-level rules; never trust client-supplied game state. |
| Shared types | `packages/contracts` | Request/response shapes shared by the client and API. |
| Durable data | Supabase Auth and Postgres with RLS | Account-backed profiles and saved avatar settings after consent and access rules are defined. |
| Realtime rooms | Colyseus on Node.js | A later, separate authoritative game-room service; do not send per-frame movement through Supabase. |

Keep the realtime room server separate from profile storage: the game server owns live room state, while Supabase stores only durable data. Add a dedicated realtime workspace when private-room membership, authentication, and safety requirements are ready.

## Local development

Requirements: Node.js `>=22.12.0` and npm.

The repository pins Node.js `22.12.0` in `.nvmrc` and npm `10.9.2` in `package.json`. In VS Code, choose **Dev Containers: Reopen in Container** to use the included Node.js environment; it installs workspace dependencies on first start and forwards the web/API ports.

```sh
npm install
npm run dev
```

`npm run dev` starts the main React game at `http://localhost:5173` and the API at `http://localhost:3001`. Vite proxies `/api` requests to the local API. The React app does not create an account or join a live room. `npm run dev:prototype` serves the separate root `index.html` visual prototype at `http://localhost:5173`.

Useful commands:

```sh
npm run typecheck
npm run build
```

The standalone prototype uses Three.js from a CDN and needs internet access. Open it through `npm run dev:prototype` for the latest version; opening the file directly also runs it but bypasses npm/Vite.

## Supabase setup

1. Create a Supabase project only after deciding the guardian-consent and account model.
2. Copy `.env.example` to `apps/web/.env.local` and add the project's URL and public anon/publishable key.
3. Apply the migration in `supabase/migrations` using the Supabase CLI after reviewing it.
4. Keep service-role credentials on trusted server infrastructure only. Never put them in the browser app.

The migration enables Row Level Security and permits each authenticated account to access only its own profile. It does not configure signup, consent collection, multiplayer visibility, or public profile discovery.

## Child-safety baseline

- Use aliases only; do not request real names, contact details, exact location, or school identifiers for gameplay.
- Keep open text chat and public room discovery off by default. The current demo lets the player type messages in a local-only chat preview; messages are not delivered to classmates or stored. Preset greetings and classmate selection are also simulated.
- Define guardian consent, age-appropriate account flows, reporting/blocking, retention, and deletion before enabling accounts or multiplayer.
- Validate room membership and movement on the server. Never trust a client to decide another player's identity or position.
