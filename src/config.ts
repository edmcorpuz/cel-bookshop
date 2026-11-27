// Central knobs. See README "Config".

const query = new URLSearchParams(location.search)

/** Auto-reload interval. `?refreshMs=20000` overrides it for testing. */
export const REFRESH_INTERVAL_MS = Number(query.get('refreshMs')) || 3_600_000
/** How long the "Refreshing in…" toast counts down before reloading. */
export const REFRESH_WARNING_MS = 30_000
/** "Not now" pushes the reload back by this much. */
export const REFRESH_SNOOZE_MS = 5 * 60_000

/** Dan / D.B. Management Group contact details (from dbmgjobs.online). */
export const CONTACT = {
  name: 'Dan Beaulieu',
  company: 'D.B. Management Group',
  email: 'danbbeaulieu@aol.com',
  linkedin: 'https://www.linkedin.com/company/db-management-group/',
  form: 'https://dbmgjobs.online/contact',
  site: 'https://dbmgjobs.online',
}

/** Cel outline: thin and dark plum instead of black, so it reads as ink without looking harsh. 0 turns it off. */
export const OUTLINE_PX = 1.25
export const OUTLINE_COLOR = '#1d1630'

/** DBMG brand: deep navy + gold, warm wood for the nook itself. */
export const PALETTE = {
  ink: '#0b1022', // text on paper: navy-black
  navy: '#050a18',
  navyMid: '#0f1b36',
  wall: '#1a2a52',
  gold: '#f5c518',
  accent: '#f5c518', // the one UI / highlight colour
  text: '#e8edf7',
  muted: '#aab7ce',
  woodLight: '#b07a45',
  wood: '#8b5a2b',
  woodDark: '#5e3a1a',
  paper: '#f4ecd8',
  floor: '#4a2f1c',
  spines: ['#1f3a6e', '#f5c518', '#b8323a', '#1f8a84', '#efe2c4', '#2f5d3a', '#6a4a8c', '#d9672b'],
}

/** Wall-mounted nook on a low cabinet, in metres. A GLB bookshelf must match these. */
export const SHELF = {
  width: 1.1,
  base: 0.62, // cabinet top = bottom of the lowest shelf
  levelGap: 0.33,
  levels: 3,
  depth: 0.3,
  board: 0.026,
  side: 0.04,
}
export const SHELF_TOP = SHELF.base + SHELF.levels * SHELF.levelGap + 0.03

export const CAMERA = {
  eyeHeight: 1.6,
  distance: 1.7, // from the spine line, landscape
  distancePortrait: 2.6,
  basePitch: -0.08, // looking slightly down at the nook
  fov: 50,
  maxYaw: 0.12,
  maxPitch: 0.1,
}

export const DPR = Math.min(window.devicePixelRatio || 1, 2)
