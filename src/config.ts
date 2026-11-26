// Central knobs. See README "Config".

const query = new URLSearchParams(location.search)

/** Auto-reload interval. `?refreshMs=20000` overrides it for testing. */
export const REFRESH_INTERVAL_MS = Number(query.get('refreshMs')) || 3_600_000
/** How long the "Refreshing in…" toast counts down before reloading. */
export const REFRESH_WARNING_MS = 30_000
/** "Not now" pushes the reload back by this much. */
export const REFRESH_SNOOZE_MS = 5 * 60_000

/** Ink outline width in CSS pixels (multiplied by device pixel ratio). */
export const OUTLINE_PX = 3
export const OUTLINE_HOVER_PX = 5

export const PALETTE = {
  ink: '#16110d',
  accent: '#d7102f', // the one UI / highlight colour
  woodLight: '#a8703c',
  wood: '#8b5a2b',
  woodDark: '#5e3a1a',
  paper: '#f4e8cf',
  wall: '#e8d2a6',
  floor: '#7a4a28',
  spines: ['#c8323a', '#1f8a84', '#e0a526', '#24356b', '#3e7a3a', '#7a3e6b', '#d9672b', '#efe2c4'],
}

/** Shelf geometry in metres. A GLB bookshelf must match these. */
export const SHELF = {
  width: 3.2,
  height: 2.1,
  depth: 0.34,
  levels: 5,
  board: 0.03,
  side: 0.05,
  bays: 2,
}

export const CAMERA = {
  eyeHeight: 1.6,
  distance: 2.25, // from the spine line, landscape
  distancePortrait: 1.85,
  fov: 55,
  maxYaw: 0.18,
  maxPitch: 0.16,
}

export const DPR = Math.min(window.devicePixelRatio || 1, 2)
