# Shelter Network

A 2D survival path-drawing puzzle game built with **HTML5**, **CSS3**, **vanilla JavaScript**, and the **HTML5 Canvas API**. Runs directly in any modern web browser with zero external dependencies or build steps.

## How to Run
Open `index.html` directly in your browser (desktop or mobile) and click **PLAY**.

## Project Structure
```text
shelter network/
├── index.html          # Main document, Canvas host, HUD, Main Menu & modals
├── style.css           # Responsive dark survival UI, buttons, layout & animations
├── README.md           # Project overview, controls & 25-phase development roadmap
├── assets/
│   └── cover.jpg       # 16:9 game cover artwork for the Main Menu
└── js/
    ├── audio.js        # Procedural Web Audio synthesizer (wind, draw hum, chimes, SFX)
    ├── levels.js       # 5 escalating handcrafted levels + procedural bonus generator
    ├── obstacles.js    # Static obstacles, danger/blocked/acid/ice zones & collision math
    ├── hazards.js      # Moving hazards (storm, barrier, zone_mover, drone) & safety check
    ├── shelter.js      # Shelters, relays, icons, caches, tutorial arc & BFS validation
    ├── player.js       # Path drawing helpers, simplification, cost & conduit rendering
    ├── ui.js           # HUD, Level Select, How-to-Play, Pause, Victory/Game Over & saves
    ├── game.js         # Core Game engine, requestAnimationFrame loop & Canvas renderer
    └── main.js         # Bootstrap entry point initializing Shelter Network
```

## Controls
- **Drag (Mouse / Touch)** from `ALPHA` Hub, any Outpost Shelter, or Relay Node to draw a safe path
- **Right-Click** on a completed path to erase it and refund its cable
- **Z** — Undo last path | **C** — Clear all paths | **R** — Restart level
- **H / ?** — How to Play | **M** — Mute / Unmute audio | **Esc** — Pause / Resume

## The 5 Playable Levels
1. **Level 1 — Basic Connection**: 2 shelters (`ALPHA`, `BETA`), 2 static rock ridges, `60s`, animated 3-step drawing guide.
2. **Level 2 — Narrow Corridor**: 4 shelters, 5 static obstacles (`RIDGE` & `TOXIC`), tighter `48s` timer and `1460m` cable budget.
3. **Level 3 — Dangerous Zones**: 4 shelters + Relay `R-01`, `RADIATION`, `COLLAPSED`, `ACID ZONE`, geothermal `VENT`s & Thin Ice (`1.5×`).
4. **Level 4 — Moving Hazards**: 6 shelters, moving `barrier` blocks, sweeping `zone_mover` danger zones, storm cell, `95s` timer.
5. **Level 5 — Ultimate Survival (Final)**: Expanded `1320 × 790` map, 7 shelters + 2 relays, all static/environmental zones + 6 moving hazards, `84s` survival timer.

## 25 Development Phases
1. **Concept & Core Design** — Define the survival path-drawing puzzle loop and win/lose rules.
2. **Project Architecture** — Organize cleanly into `index.html`, `style.css`, `README.md`, `assets/`, and modular `js/` files.
3. **HTML5 Canvas Setup** — Configure full-viewport DPR-scaled `<canvas>` with responsive board letterboxing.
4. **Game Layout & Styling** — Craft the dark arctic dispatch theme in `style.css`.
5. **Game Cover & Main Menu** — Integrate 16:9 cover artwork, animated title, Play, Levels, and How to Play buttons.
6. **Pre-Baked Terrain Renderer** — Generate topographic contour lines, snow drifts, and tactical grid on an offscreen canvas.
7. **Shelter & Relay System (`js/shelter.js`)** — Build `ALPHA` hub, outpost icons (`med`, `bio`, `hydro`, `comms`, `power`, `home`), relays, and distress beacons.
8. **Connection Validation (BFS)** — Implement graph traversal verifying live power flow from `ALPHA` to every shelter.
9. **Player Path Drawing (`js/player.js`)** — Add pointer/touch sampling, polyline simplification, magnetic snapping, and erase/undo/clear.
10. **Cable Budget & Thin Ice Zones** — Enforce path length limits with `1.5×` cost inside thin-ice ellipses.
11. **Static Obstacles (`js/obstacles.js`)** — Add impassable rock ridges, geothermal vents, and bubbling toxic clouds.
12. **Environmental Danger Zones** — Add elliptical `RADIATION`, `COLLAPSED`, and `ACID ZONE` areas blocking direct routes.
13. **Moving Hazards (`js/hazards.js`)** — Build counter-phased storms, sliding barriers, moving danger zones, and patrol drones.
14. **Collision Detection Engine** — Add sub-stepped segment checks and real-time interception of active paths by movers.
15. **Bonus Supply Caches** — Place collectible `+Time` and `+Cable` caches with risk-reward detours.
16. **Survival Countdown Timer** — Add real-time countdown, `-3s` hazard penalty, urgency pulse, and storm acceleration.
17. **Score & Star System** — Track shelter links, cache bonuses, cable efficiency, clean-run bonus, and 1–3 star ratings.
18. **Level 1–5 Handcrafted Maps (`js/levels.js`)** — Design 5 escalating levels culminating in the expanded Level 5 finale.
19. **Procedural Bonus Mode** — Add MST-budgeted procedural sector generator for endless replayability.
20. **Web Audio Synthesizer (`js/audio.js`)** — Create wind bed, drawing pitch hum, link chimes, alarms, victory & fail cues.
21. **UI & Modals (`js/ui.js`)** — Implement Level Select grid, How-to-Play guide, Pause, Victory, and Game Over screens.
22. **Progress Persistence** — Save cleared levels, stars, best scores, and unlock state via `localStorage`.
23. **Touch & Multi-Touch Hardening** — Add `activePointerId` tracking and `touchmove` scroll prevention for mobile play.
24. **CSS Animations & Responsive Breakpoints** — Add smooth transitions, reduced-motion support, and `900px`/`680px`/`480px`/`520px-h` layouts.
25. **Verification & Polish** — Run syntax checks, DOM ID validation, CSS brace check, and headless solvability/collision audits across all 5 levels.
