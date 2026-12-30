# Slope Tanks

A zero-build HTML5 Canvas + ES Modules turn-based artillery game powered by **`y = mx + b`** linear-and-parabolic trajectory math.

## Features
- **5 Destructible Biomes**: Hills, Caves, Canyon, Arctic, and Volcano with pixel-accurate terrain craters and falling supply crates.
- **`y = mx + b` Aiming Engine**: Dial in slope (`m`), intercept/power (`b`), and gravity curvature (`k`) with live rise/run triangles and trajectory previews.
- **Armory & Progression**: Unlockable tank chassis and special weapons (Bouncer Ball, Cluster Bomb, Bunker Drill, Laser Beam, Cryo Shell, Napalm, etc.) with persistent coin progression.
- **3 Multiplayer Modes**:
  - **Local / Bots**: Pass-and-play + Easy/Medium/Hard AI bots.
  - **Same-Browser Room**: Multi-tab offline play via `BroadcastChannel` room codes.
  - **Online Room**: Real-time WebSocket relay powered by Cloudflare Workers + Durable Objects.
- **Installable PWA**: Offline-capable via `sw.js` and `manifest.json`.

## Run Locally

Start any static HTTP server from the project root (ES modules require HTTP, not `file://`):

```bash
python3 -m http.server 8765
```

Then open [http://localhost:8765](http://localhost:8765) in your browser.

## Install as a PWA App

1. Serve over `localhost` or HTTPS.
2. Click the **📲 Install App** button in the Lobby header (when prompted by Chromium/Edge/Android) or use your browser's **Install / Add to Home Screen** menu.
3. Once installed, Slope Tanks runs in standalone landscape mode and caches its app shell for offline play.

## Deploy Online Multiplayer Relay (Cloudflare Workers)

The WebSocket room relay lives in `server/`:

```bash
cd server
npx wrangler deploy
```

Copy the deployed `*.workers.dev` URL into the **Relay Server URL** field under the **Online Room** tab in the Lobby.

## How `y = mx + b` Aiming Works

- **`m` (Slope, `-3.0` to `3.0`)**: Sets your barrel angle (`θ = atan(m)`). Positive `m` aims upward; negative `m` aims downward (great from high ground or cave ceilings).
- **`b` (Y-Intercept / Power, `1.0` to `15.0`)**: Scales initial launch speed (`220 + b * 46` px/s).
- **`k` (Curve, `0.25` to `2.0`)**: Scales effective gravity (`BASE_GRAVITY * k`). Lower `k` produces flatter, laser-like arcs; higher `k` creates steep lob shots over terrain walls.
- **Controls**:
  - `A` / `D` or `◀ Move` / `Move ▶`: Drive tank left/right while fuel remains.
  - `◀ Left` / `Right ▶`: Flip firing direction.
  - `Space` or **FIRE!**: Launch the selected weapon.
