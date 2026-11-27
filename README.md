# Dan's Book Nook

A cel-shaded, first-person 3D book nook for Dan Beaulieu of [D.B. Management Group](https://dbmgjobs.online). Browse a wall nook of his own books, pull a book off it, watch it fly into your hands and open, then read and turn real pages. Or skip all that and read in a plain full-screen reader. Dan's LEGO-style buildings sit on top (an NYC brownstone, a walk-up with a fire escape and water tower, and a navy-and-gold corner bookshop); hover them.

Styled in the DBMG brand: deep navy `#050a18`, gold `#f5c518`, Space Grotesk headings and Geist text. **Contact Dan** (header button, or click the DBMG poster) offers email, LinkedIn and the DBMG contact form. **Search** (header button or `/`) looks through titles, authors and page text; picking a hit slides to the book and bookmarks the matching page.

Frontend only (phase 1). Books come from a mock data layer.

## Setup

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
npm test           # auto-refresh state machine (Node's built-in test runner)
```

Node 20.19+ or 22.12+.

## Dan's books

The nook holds Dan Beaulieu's own books, imported from his Word manuscripts:

- *The Girl* (a novel)
- *It's Only Common Sense: Customer Service Edition* and *Brand Storytelling Mastery: Selling Without Selling*, from his Common Sense series (each with the series introduction up front)
- *Global Sourcing: Building Bridges for a Better Future*
- *Modern Hiring*, with Steve Williams

Books Dan wrote under a client's name (for example the *Factory 5.0* and *Global Sourcing: The Path to the Future* manuscripts) are left out on purpose.

The nook holds only Dan's books. To add or refresh one:

```bash
python tools/import-books.py "<manuscript>.docx" <slug> "<Title>" "<Subtitle>" [--prepend intro.docx]
```

That writes `src/data/books/<slug>.json` (chapters as `# `, sections as `## `, paragraphs). Word placeholders, the cover block and the table of contents are dropped, and a chapter repeated twice in a row is kept once. On load the site lays the text out into pages with the same fonts it draws them in (`paginate` in `scene/textures.ts`), so nothing is clipped. Each book is its own lazily loaded chunk, and only the pages near the open spread are kept as GPU textures.

## Controls

| | Desktop | Touch | Keyboard |
|---|---|---|---|
| Look around | move the mouse (limited yaw/pitch) | — | — |
| Slide along the shelf | scroll wheel, or drag | drag / swipe (portrait also pans vertically) | arrow keys move focus, the camera follows |
| Pick a book | click a spine | tap a spine | Tab / arrows, then Enter |
| Search | Search button | Search button | `/` |
| Turn a page | click the right or left page, ← → | swipe, tap a page | ← → |
| Back to the shelf | "Back to shelf" button | same | Esc (closes an open panel first) |
| Read without animation | "Read in Full Screen" on the book card or in the reading view | same | same |

**Skip animations** (top right) sends every pick straight to the full-screen reader. It is saved in `localStorage` and defaults to on when the OS asks for reduced motion.

## How it fits together

```
src/
  config.ts              all knobs (see below)
  data/books.ts          fetchBooks(): the one place to plug in a backend
  data/books/*.json      Dan's books, imported from his manuscripts
  state/store.ts         zustand: mode, focused/active book, page, rail, reader prefs
  scene/
    Bookshop.tsx         canvas, lights, room, DBMG poster, camera rail, dust, shader prewarm
    Bookshelf.tsx        nook + cabinet, bookends, plant, book stack, PCB plaque, the held book
    Book.tsx             ShelfBook (one box) + BookRig (covers, hinge, page block, curling page)
    LegoHouses.tsx       brick/tile/slope/round builder, instanced parts + studs, sign, minifigs, wobble
    Materials.ts         shared materials by finish (wood grain, cloth weave, paper, LEGO plastic, brushed gold) + cel bands
    Outline.tsx          thin inverted-hull ink line (OUTLINE_PX)
    ModelSlot.tsx        GLB-or-procedural switch driven by models.json
    layout.ts            deterministic shelf packing + keyboard neighbours
    textures.ts          canvas textures: spines, covers, pages
  animation/getBookTimeline.ts   GSAP: pull → bring → open (+ reverse to return)
  hooks/useAutoRefresh.ts        hourly reload, deferral, visibility pause, restore
  ui/                    HUD, Contact, Search, book card, full-screen reader, a11y shelf nav, 2D fallback, loader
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
| `OUTLINE_PX` / `OUTLINE_COLOR` | `1.25` / `#1d1630` | cel ink line width in CSS px (× device pixel ratio); `0` turns lines off |
| `CONTACT` | Dan's email, DBMG LinkedIn, contact form | used by the Contact panel and the poster |
| `PALETTE` | DBMG navy + gold, wood, paper, spines | scene + UI colours; `accent` (gold) is the one highlight colour |
| `SHELF` | 1.1 m wide, 3 levels from 0.62 m, 0.3 m deep | nook geometry; book layout derives from it |
| `CAMERA` | eye 1.6 m, distance 1.7 m (2.6 portrait), fov 50 | first-person rail |

Lighting lives in `Bookshop.tsx` (`Lights`: hemisphere fill, one soft shadow-casting key light, the brass lamp, and a studio-style environment built from `Lightformer`s, rendered once with no download). Material finishes are in `Materials.ts`: every surface gets a procedural detail texture that is also its bump map (wood grain, cloth weave, paper fibre, brushed metal), and `celify` quantises the direct light into three soft-edged bands (`celBand`) while ambient light and reflections stay smooth. Open pages skip the bands so text stays readable. Every imported book appears on the shelf; the layout spreads them over the shelves.

## Swapping in new models

1. Generate and optimise a `.glb` with the pipeline in [`tools/asset-pipeline/README.md`](tools/asset-pipeline/README.md), or bring your own.
2. Put it in `public/models/`.
3. In `public/models/models.json` set the slot's `file` (and `scale` to convert to metres):
   ```json
   { "name": "lego-walkup", "file": "lego-walkup.glb", "scale": 0.5, "purpose": "..." }
   ```
Slots: `bookshelf`, `lego-brownstone`, `lego-walkup`, `lego-bookshop`, `lego-tree`, `lamp`, `decor-plant`. Loaded models keep their own PBR materials and get soft shadows. If a file is missing or broken, the procedural model is used. A GLB bookshelf must match the `SHELF` dimensions, since books are placed from them.

## Accessibility

- Every book is also a real (visually hidden) button in a `Bookshelf` nav: Tab, arrows and Enter work, and screen readers get "Title by Author, shelf N".
- The full-screen reader is a modal dialog with real text, labelled controls, a progress bar, and light/sepia/dark themes.
- `prefers-reduced-motion` turns on "Skip animations" by default and stops CSS animations.
- No WebGL → an illustrated 2D shelf; each spine opens the full-screen reader.
- UI text is `#e8edf7` / `#aab7ce` on navy, or navy on gold; all well above 4.5:1.

## Performance notes

- three.js loads as a separate chunk after the UI shell; a CSS book-flipping loader covers the gap.
- LEGO buildings use instancing with per-instance colour: about 5 draw calls per building.
- Each book is a real little object (two overhanging cover boards, a rounded cloth spine, a page block with page-edge lines); about 4 draw calls per book, plus the shadow pass.
- Measured on this machine's GPU with shadows on: median frame 6.9 ms, p99 7.3 ms through open → page turns → close.
- No hitches during the book animation: shader variants the rig needs are compiled at startup (`Prewarm`), the hovered book's cover and first spread are drawn and uploaded while you hover, the rest of the pages upload one per frame while the book flies in, and page turns only swap textures on long-lived materials (the back of a turning page reuses the same texture via mirrored UVs).
- Not done: stylised hands, and screen-space ambient occlusion (left out to keep phones smooth).
