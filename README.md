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
- The React app includes quest and classmates screens. Those screens currently use local in-browser state; there is no account-backed progress, live multiplayer, or delivered chat yet. Open text chat and public room discovery remain off.
- The root `index.html`, served by `npm run dev:prototype`, is a separate legacy visual prototype. Use `npm run dev` for the main game. GitHub Pages publishes the React app from `apps/web`; it does not replace or alter the school-world source.
- `apps/server` is a separate API process with a health endpoint. Its response explicitly marks the database and multiplayer services as not configured.
- The profile migration is a starting point for private, owner-only avatar/profile data. It has not been applied to a Supabase project.
- Account access uses Supabase Auth. Students sign in with their school code (for example `OL435`) and password; teachers use their school-issued teacher code and password. First-time registration also requires a one-use activation code pre-provisioned by the school. Codes and profile data are checked and stored by the API/Supabase, not browser `localStorage`.
- Enrollment codes are not self-issued. A trusted school administrator must provision each account/activation-code pair in `account_enrollment_codes`; the database stores only SHA-256 digests of the codes. Never expose the Supabase service-role key in the web app.
- Game progress, quests, chat, and multiplayer remain local/demo features. Authentication does not make those features server-persisted or enable chat/multiplayer.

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

`npm run dev` starts the main React game at `http://localhost:5173` and the API at `http://localhost:3001`. Vite proxies `/api` requests to the local API. To enable account access locally, copy `apps/web/.env.example` to `apps/web/.env.local` and set `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and `VITE_API_URL` (leave it blank to use Vite's local `/api` proxy). Copy `apps/server/.env.example` to `apps/server/.env` and set `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, and the allowed `WEB_ORIGINS`. Apply the migrations in order before creating accounts. The Supabase secret key belongs only in the API host's private environment, never in the browser app or GitHub Pages variables. `npm run dev:prototype` serves the separate root `index.html` visual prototype at `http://localhost:5173`.

Useful commands:

```sh
npm run typecheck
npm run build
```

The standalone prototype uses Three.js from a CDN and needs internet access. Open it through `npm run dev:prototype` for the latest version; opening the file directly also runs it but bypasses npm/Vite.

## Supabase setup

1. Create a Supabase project and complete the guardian-consent and account model decisions before enrolling real students.
2. Deploy the API to Render from the repository's `render.yaml` Blueprint. Set `SUPABASE_URL` and a newly rotated `SUPABASE_SECRET_KEY` when Render prompts for private values; keep the Pages origin in `WEB_ORIGINS`. GitHub Pages is static and cannot host the API.
3. In the GitHub repository, open **Settings → Secrets and variables → Actions → Variables** and add `VITE_API_URL` (the Render service URL, without a trailing slash), `VITE_SUPABASE_URL`, and `VITE_SUPABASE_PUBLISHABLE_KEY`. The Pages workflow builds `apps/web` with the `/Octoland2/` base path; account buttons remain disabled until these public build variables are configured.
4. Apply both migrations in `supabase/migrations` using the Supabase CLI after reviewing them.
5. Have a trusted school administrator pre-provision each school-issued account code. With the API environment configured, run `npm run provision-code --workspace=@octoland/server -- student OL435 7А` for a student or `npm run provision-code --workspace=@octoland/server -- teacher TCH01` for a teacher. The tool stores only SHA-256 digests and prints a random one-time activation code once; deliver it privately and do not reuse it.
6. Keep `SUPABASE_SECRET_KEY` on trusted API infrastructure only. Never put it in the browser app, Pages build variables, or source control. If a secret key has been shared or committed, revoke it and issue a new one.

The migrations enable Row Level Security, bind profile roles and codes to server-controlled JWT app metadata, and permit each authenticated account to access only its own profile. They do not configure guardian consent, teacher authorization workflows, multiplayer visibility, or public profile discovery.

## Child-safety baseline

- Use aliases only; do not request real names, contact details, exact location, or school identifiers for gameplay.
- Keep open text chat and public room discovery off by default. The current demo lets the player type messages in a local-only chat preview; messages are not delivered to classmates or stored. Preset greetings and classmate selection are also simulated.
- Define guardian consent, age-appropriate account flows, reporting/blocking, retention, and deletion before enabling accounts or multiplayer.
- Validate room membership and movement on the server. Never trust a client to decide another player's identity or position.
