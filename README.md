# Dan's Book Nook

A cel-shaded, first-person 3D bookshop. Browse a tall wooden shelf, pull a book off it, watch it fly into your hands and open, then read and turn real pages. Or skip all that and read in a plain full-screen reader. Dan's LEGO houses sit on top of the shelf; hover them.

Frontend only (phase 1). Books come from a mock data layer.

## Setup

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
npm test           # auto-refresh state machine (Node's built-in test runner)
```

Node 20.19+ or 22.12+.

## Controls

| | Desktop | Touch | Keyboard |
|---|---|---|---|
| Look around | move the mouse (limited yaw/pitch) | — | — |
| Slide along the shelf | scroll wheel, or drag | drag / swipe (portrait also pans vertically) | arrow keys move focus, the camera follows |
| Pick a book | click a spine | tap a spine | Tab / arrows, then Enter |
| Turn a page | click the right or left page, ← → | swipe, tap a page | ← → |
| Back to the shelf | "Back to shelf" button | same | Esc |
| Read without animation | "Read in Full Screen" on the book card or in the reading view | same | same |

**Skip animations** (top right) sends every pick straight to the full-screen reader. It is saved in `localStorage` and defaults to on when the OS asks for reduced motion.

## How it fits together

```
src/
  config.ts              all knobs (see below)
  data/books.ts          fetchBooks(): the one place to plug in a backend
  data/books.mock.ts     6 hand-written books + generated volumes
  state/store.ts         zustand: mode, focused/active book, page, rail, reader prefs
  scene/
    Bookshop.tsx         canvas, lights, room, camera rail, dust motes
    Bookshelf.tsx        frame, bookends, plant, shelf books, the held book
    Book.tsx             ShelfBook (one box) + BookRig (covers, hinge, page block, curling page)
    LegoHouses.tsx       brick-by-brick builder, instanced bricks + studs, flicker, wobble
    ToonMaterial.ts      3-step gradientMap + hard rim band (onBeforeCompile)
    Outline.tsx          inverted-hull ink lines (constant pixel width)
    ModelSlot.tsx        GLB-or-procedural switch driven by models.json
    layout.ts            deterministic shelf packing + keyboard neighbours
    textures.ts          canvas textures: spines, covers, pages
  animation/getBookTimeline.ts   GSAP: pull → bring → open (+ reverse to return)
  hooks/useAutoRefresh.ts        hourly reload, deferral, visibility pause, restore
  ui/                    HUD, book card, full-screen reader, a11y shelf nav, 2D fallback, loader
tools/asset-pipeline/    TRELLIS + Hunyuan3D-2 → Blender → gltf-transform
```

**Mode flow:** `shelf → opening → reading → closing → shelf`, or `shelf → fullscreen → shelf`. "Read in Full Screen" works from the shelf and from the 3D reading view.

**Auto-refresh:** the page reloads after 60 minutes of *visible* time (hidden tabs pause the countdown). While a book is open the reload waits; once it's closed, a "Refreshing in 30s… Not now" toast appears, and "Not now" pushes it back 5 minutes. Before reloading, the focused book, per-book bookmarks, camera rail position and last reader mode are saved to `sessionStorage` and restored on load. Add `?refreshMs=5000` to the URL to try it quickly.

## Config (`src/config.ts`)

| Constant | Default | What |
|---|---|---|
| `REFRESH_INTERVAL_MS` | `3_600_000` | reload interval (`?refreshMs=` overrides) |
| `REFRESH_WARNING_MS` | `30_000` | toast countdown |
| `REFRESH_SNOOZE_MS` | `300_000` | "Not now" delay |
| `OUTLINE_PX` / `OUTLINE_HOVER_PX` | `3` / `5` | ink line width in CSS px (× device pixel ratio) |
| `PALETTE` | wood, paper, spines, `accent` | scene + UI colours; `accent` is the one highlight colour |
| `SHELF` | 3.2 × 2.1 × 0.34 m, 5 levels, 2 bays | shelf geometry; book layout derives from it |
| `CAMERA` | eye 1.6 m, distance 2.25 m (1.85 portrait), fov 55 | first-person rail |

Light bands live in `ToonMaterial.ts` (`gradientMap`: 3 texels = shadow / mid / lit). The rim threshold and colour are in the same file.

## Swapping in new models

1. Generate and optimise a `.glb` with the pipeline in [`tools/asset-pipeline/README.md`](tools/asset-pipeline/README.md), or bring your own.
2. Put it in `public/models/`.
3. In `public/models/models.json` set the slot's `file` (and `scale` to convert to metres):
   ```json
   { "name": "lego-lighthouse", "file": "lego-lighthouse.glb", "scale": 0.35, "purpose": "..." }
   ```
Slots: `bookshelf`, `lego-cottage`, `lego-townhouse`, `lego-tree`, `lego-shop`, `lego-lighthouse`, `lamp`, `decor-plant`. Each loaded mesh gets the toon material (albedo kept, PBR dropped) and an ink outline. If a file is missing or broken, the procedural model is used. A GLB bookshelf must match the `SHELF` dimensions, since books are placed from them.

## Accessibility

- Every book is also a real (visually hidden) button in a `Bookshelf` nav: Tab, arrows and Enter work, and screen readers get "Title by Author, shelf N".
- The full-screen reader is a modal dialog with real text, labelled controls, a progress bar, and light/sepia/dark themes.
- `prefers-reduced-motion` turns on "Skip animations" by default and stops CSS animations.
- No WebGL → an illustrated 2D shelf; each spine opens the full-screen reader.
- UI text is white on near-black, white on `#d7102f` (5.2:1), or near-black on cream.

## Performance notes

- three.js loads as a separate chunk after the UI shell; a CSS book-flipping loader covers the gap.
- LEGO houses use instancing with per-instance colour: about 3 draw calls per house plus outlines.
- Shelf books are individual meshes (each needs its own spine texture and hover/pull animation). With ~200 spines this is about 400 draw calls including outlines. If mobile needs more headroom, the next step is an instanced spine atlas.
- Not done: the optional screen-space Sobel edge pass (the inverted hull already gives every object an outline) and stylised hands.
