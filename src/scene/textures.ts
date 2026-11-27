import * as THREE from 'three'
import { PALETTE } from '../config'
import type { Book } from '../data/books'
import { rng } from '../data/rng'

const cache = new Map<string, THREE.CanvasTexture>()
const DISPLAY = '"Space Grotesk", "Arial Black", sans-serif'
const BODY = 'Georgia, "Times New Roman", serif'

function canvasTexture(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat = false) {
  let t = cache.get(key)
  if (t) return t
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  cache.set(key, t)
  return t
}

const isLight = (hex: string) => {
  const c = new THREE.Color(hex) // linear RGB
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b > 0.3
}
const inkOn = (hex: string) => (isLight(hex) ? PALETTE.ink : '#f3e2b0')
const shade = (hex: string, k: number) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString()

function wrap(c: CanvasRenderingContext2D, text: string, maxW: number) {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    const test = line ? `${line} ${word}` : word
    if (c.measureText(test).width > maxW && line) {
      lines.push(line)
      line = word
    } else line = test
  }
  if (line) lines.push(line)
  return lines
}

/** fine cloth weave so covers don't read as flat plastic */
function weave(c: CanvasRenderingContext2D, w: number, h: number, seed: number) {
  const r = rng(seed)
  for (let i = 0; i < (w * h) / 60; i++) {
    c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)'
    c.fillRect(r() * w, r() * h, 1 + r() * 2, 1)
  }
}

/** Wraps around the rounded spine: u = across the spine, v = along it. */
export function spineTexture(book: Book) {
  return canvasTexture(`spine:${book.id}`, 160, 896, (c) => {
    c.fillStyle = book.spineColor
    c.fillRect(0, 0, 160, 896)
    weave(c, 160, 896, book.id.length * 31 + book.title.length)
    const fg = inkOn(book.spineColor)
    c.fillStyle = fg
    for (const y of [52, 66, 830, 844]) c.fillRect(18, y, 124, 4)
    c.save()
    c.translate(80, 448)
    c.rotate(Math.PI / 2)
    let size = 54
    c.font = `700 ${size}px ${DISPLAY}`
    const title = book.title.toUpperCase()
    while (c.measureText(title).width > 680 && size > 24) c.font = `700 ${--size}px ${DISPLAY}`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(title, 0, 3)
    c.restore()
  })
}

export function coverTexture(book: Book) {
  return canvasTexture(`cover:${book.id}`, 768, 1056, (c) => {
    const fg = inkOn(book.spineColor)
    c.fillStyle = book.spineColor
    c.fillRect(0, 0, 768, 1056)
    weave(c, 768, 1056, book.title.length * 17)
    // hinge groove near the spine
    c.fillStyle = shade(book.spineColor, 0.75)
    c.fillRect(0, 0, 26, 1056)
    c.strokeStyle = fg
    c.globalAlpha = 0.9
    c.lineWidth = 5
    c.strokeRect(70, 60, 640, 936)
    c.lineWidth = 2
    c.strokeRect(86, 76, 608, 904)
    c.globalAlpha = 1
    c.fillStyle = fg
    c.textAlign = 'center'
    c.font = `700 78px ${DISPLAY}`
    const lines = wrap(c, book.title.toUpperCase(), 540)
    lines.forEach((l, i) => c.fillText(l, 390, 330 + i * 90 - (lines.length - 1) * 40))
    c.fillRect(350, 560, 80, 4)
    if (book.subtitle) {
      c.font = `500 34px ${DISPLAY}`
      wrap(c, book.subtitle, 520).forEach((l, i) => c.fillText(l, 390, 625 + i * 44))
    }
    c.font = `italic 38px ${BODY}`
    c.fillText(book.author, 390, 880)
  })
}

const PAGE_W = 768
const PAGE_H = 1056

export const blankTexture = () =>
  canvasTexture('blank', 8, 8, (c) => {
    c.fillStyle = PALETTE.paper
    c.fillRect(0, 0, 8, 8)
  })

// ---------- book pages ----------
// Page text is a list of segments joined by "\n": "# " chapter heading,
// "## " section heading, anything else a paragraph (or the part of one that
// fits). `paginate` and `drawPageBody` share these metrics, so a page laid out
// here is drawn with exactly the same line breaks.
const TEXT_X = 85
const TEXT_W = PAGE_W - 170
const TEXT_TOP = 120
const TEXT_BOTTOM = PAGE_H - 110
type Kind = 'h1' | 'h2' | 'p'
const STYLE: Record<Kind, { font: string; line: number; before: number; after: number }> = {
  h1: { font: `700 46px ${DISPLAY}`, line: 58, before: 40, after: 34 },
  h2: { font: `700 34px ${DISPLAY}`, line: 46, before: 18, after: 6 },
  p: { font: `34px ${BODY}`, line: 50, before: 0, after: 16 },
}
const kindOf = (seg: string): [Kind, string] => (seg.startsWith('# ') ? ['h1', seg.slice(2)] : seg.startsWith('## ') ? ['h2', seg.slice(3)] : ['p', seg])
const prefix: Record<Kind, string> = { h1: '# ', h2: '## ', p: '' }

let measureCtx: CanvasRenderingContext2D | null = null

/** Lay book blocks out into pages that exactly fit the page texture. */
export function paginate(blocks: string[]): string[] {
  const c = (measureCtx ??= document.createElement('canvas').getContext('2d')!)
  const pages: string[] = []
  let page: string[] = []
  let y = TEXT_TOP
  const flush = () => {
    if (page.length) pages.push(page.join('\n'))
    page = []
    y = TEXT_TOP
  }
  for (const block of blocks) {
    const [kind, text] = kindOf(block)
    const st = STYLE[kind]
    if (kind === 'h1') flush() // chapters start on a fresh page
    if (kind === 'h2' && y + st.before + st.line * 3 > TEXT_BOTTOM) flush() // no orphaned subheads
    c.font = st.font
    let lines = wrap(c, text, TEXT_W)
    while (lines.length) {
      const top = y === TEXT_TOP ? 0 : st.before
      const room = Math.floor((TEXT_BOTTOM - y - top) / st.line)
      if (room <= 0) {
        flush()
        continue
      }
      const take = lines.slice(0, room)
      page.push(prefix[kind] + take.join(' '))
      y += top + take.length * st.line + st.after
      lines = lines.slice(room)
      if (lines.length) flush()
    }
  }
  flush()
  return pages
}

function drawPageBody(c: CanvasRenderingContext2D, text: string) {
  let y = TEXT_TOP
  c.textAlign = 'left'
  c.textBaseline = 'alphabetic'
  for (const seg of text.split('\n')) {
    const [kind, body] = kindOf(seg)
    const st = STYLE[kind]
    if (y !== TEXT_TOP) y += st.before
    c.font = st.font
    c.fillStyle = kind === 'p' ? PALETTE.ink : '#1f3a6e'
    for (const line of wrap(c, body, TEXT_W)) {
      c.fillText(line, TEXT_X, y + st.line * 0.75)
      y += st.line
    }
    if (kind === 'h1') {
      c.fillStyle = PALETTE.gold
      c.fillRect(TEXT_X, y + 6, 90, 6)
    }
    y += st.after
  }
}

// Long books have hundreds of pages: keep only the most recent page textures on the GPU.
const PAGE_CACHE_MAX = 48
const pageLru: string[] = []

/** Page `index` of a book (blank past the end). */
export function pageTexture(book: Book, index: number) {
  if (index >= book.pages.length) return blankTexture()
  const key = `page:${book.id}:${index}`
  const i = pageLru.indexOf(key)
  if (i >= 0) pageLru.splice(i, 1)
  pageLru.push(key)
  while (pageLru.length > PAGE_CACHE_MAX) {
    const old = pageLru.shift()!
    cache.get(old)?.dispose()
    cache.delete(old)
  }
  return canvasTexture(key, PAGE_W, PAGE_H, (c) => {
    c.fillStyle = PALETTE.paper
    c.fillRect(0, 0, PAGE_W, PAGE_H)
    // soft shadow where the page curves into the spine: right edge on left-hand (even) pages
    const gutterRight = index % 2 === 0
    const g = c.createLinearGradient(gutterRight ? PAGE_W : 0, 0, gutterRight ? PAGE_W - 120 : 120, 0)
    g.addColorStop(0, 'rgba(90,70,40,0.32)')
    g.addColorStop(0.35, 'rgba(90,70,40,0.1)')
    g.addColorStop(1, 'rgba(90,70,40,0)')
    c.fillStyle = g
    c.fillRect(0, 0, PAGE_W, PAGE_H)
    c.fillStyle = PALETTE.ink
    c.textAlign = 'center'
    if (index === 0) {
      c.font = `700 62px ${DISPLAY}`
      const lines = wrap(c, book.title.toUpperCase(), 600)
      lines.forEach((l, i) => c.fillText(l, PAGE_W / 2, 330 + i * 76))
      let y = 330 + lines.length * 76
      if (book.subtitle) {
        c.font = `500 32px ${DISPLAY}`
        wrap(c, book.subtitle, 560).forEach((l) => c.fillText(l, PAGE_W / 2, (y += 44)))
      }
      c.font = `italic 38px ${BODY}`
      c.fillText(book.author, PAGE_W / 2, Math.max(660, y + 110))
      c.fillStyle = PALETTE.gold
      c.fillRect(PAGE_W / 2 - 60, Math.max(705, y + 155), 120, 8)
      c.fillStyle = '#5b5345'
      c.font = `600 22px ${DISPLAY}`
      c.fillText("DAN'S BOOK NOOK", PAGE_W / 2, PAGE_H - 70)
      return
    }
    drawPageBody(c, book.pages[index])
    c.textAlign = 'center'
    c.fillStyle = '#5b5345'
    c.font = `28px ${BODY}`
    c.fillText(String(index), PAGE_W / 2, PAGE_H - 56)
  })
}

/** Stacked page edges: fine lines that vary along u. `alongV` rotates them for faces mapped the other way. */
export function pageEdgeTexture(alongV = false) {
  const base = canvasTexture('edges', 512, 8, (c) => {
    c.fillStyle = '#efe5cc'
    c.fillRect(0, 0, 512, 8)
    const r = rng(3)
    for (let x = 0; x < 512; x += 2 + r() * 3) {
      c.fillStyle = `rgba(120,100,70,${0.12 + r() * 0.18})`
      c.fillRect(x, 0, 1, 8)
    }
  })
  if (!alongV) return base
  let t = cache.get('edges:v')
  if (!t) {
    t = base.clone()
    t.center.set(0.5, 0.5)
    t.rotation = Math.PI / 2
    cache.set('edges:v', t)
  }
  return t
}

export const wallpaperTexture = () =>
  canvasTexture(
    'wallpaper',
    256,
    256,
    (c) => {
      c.fillStyle = PALETTE.wall
      c.fillRect(0, 0, 256, 256)
      c.fillStyle = 'rgba(255,255,255,0.045)'
      for (let x = 0; x < 256; x += 32) c.fillRect(x, 0, 12, 256)
      c.fillStyle = 'rgba(245,197,24,0.09)'
      for (let y = 16; y < 256; y += 64)
        for (let x = 22; x < 256; x += 32) {
          c.beginPath()
          c.arc(x, y + ((x / 32) % 2) * 32, 3, 0, Math.PI * 2)
          c.fill()
        }
    },
    true,
  )

export const floorTexture = () =>
  canvasTexture(
    'floor',
    512,
    512,
    (c) => {
      const r = rng(11)
      for (let row = 0; row < 8; row++) {
        let x = -r() * 200
        while (x < 512) {
          const len = 180 + r() * 220
          c.fillStyle = shade(PALETTE.floor, 0.85 + r() * 0.3)
          c.fillRect(x, row * 64, len, 64)
          c.strokeStyle = 'rgba(0,0,0,0.35)'
          c.lineWidth = 2
          c.strokeRect(x, row * 64, len, 64)
          c.strokeStyle = 'rgba(255,220,170,0.06)'
          for (let g = 0; g < 5; g++) {
            c.beginPath()
            c.moveTo(x, row * 64 + 8 + g * 11 + r() * 4)
            c.bezierCurveTo(x + len / 3, row * 64 + 6 + g * 12, x + (2 * len) / 3, row * 64 + 12 + g * 10, x + len, row * 64 + 8 + g * 11)
            c.stroke()
          }
          x += len
        }
      }
    },
    true,
  )

export const rugTexture = () =>
  canvasTexture('rug', 512, 512, (c) => {
    c.fillStyle = '#22335e'
    c.fillRect(0, 0, 512, 512)
    c.strokeStyle = PALETTE.gold
    c.lineWidth = 10
    c.strokeRect(30, 30, 452, 452)
    c.lineWidth = 3
    c.strokeRect(54, 54, 404, 404)
    c.fillStyle = 'rgba(245,197,24,0.55)'
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 6; j++) {
        c.save()
        c.translate(108 + i * 60, 108 + j * 60)
        c.rotate(Math.PI / 4)
        c.fillRect(-9, -9, 18, 18)
        c.restore()
      }
    weave(c, 512, 512, 5)
  })

// ---------- surface detail: tinted by the material colour, also used as bump ----------

/** Long, wavy wood grain with darker growth lines and the odd knot. */
export const woodGrainTexture = () =>
  canvasTexture(
    'detail:wood',
    512,
    512,
    (c) => {
      const r = rng(21)
      c.fillStyle = '#e8e8e8'
      c.fillRect(0, 0, 512, 512)
      for (let i = 0; i < 140; i++) {
        const y0 = r() * 512
        const amp = 2 + r() * 6
        const freq = 0.004 + r() * 0.01
        c.strokeStyle = `rgba(60,40,20,${0.05 + r() * 0.16})`
        c.lineWidth = 0.6 + r() * 2.4
        c.beginPath()
        for (let x = -4; x <= 516; x += 8) c.lineTo(x, y0 + Math.sin(x * freq + i) * amp)
        c.stroke()
      }
      for (let k = 0; k < 3; k++) {
        const kx = r() * 512
        const ky = r() * 512
        for (let ring = 1; ring < 7; ring++) {
          c.strokeStyle = `rgba(60,35,15,${0.22 - ring * 0.025})`
          c.beginPath()
          c.ellipse(kx, ky, ring * 5, ring * 2.2, 0, 0, Math.PI * 2)
          c.stroke()
        }
      }
    },
    true,
  )

/** Book-cloth / curtain weave. */
export const weaveTexture = () =>
  canvasTexture(
    'detail:weave',
    256,
    256,
    (c) => {
      c.fillStyle = '#e6e6e6'
      c.fillRect(0, 0, 256, 256)
      for (let i = 0; i < 256; i += 2) {
        c.fillStyle = `rgba(0,0,0,${i % 4 ? 0.06 : 0.12})`
        c.fillRect(i, 0, 1, 256)
        c.fillStyle = `rgba(255,255,255,${i % 4 ? 0.05 : 0.1})`
        c.fillRect(0, i, 256, 1)
      }
      weave(c, 256, 256, 9)
    },
    true,
  )

/** Speckled fibres for paper and plaster-like matte surfaces. */
export const fibreTexture = () =>
  canvasTexture(
    'detail:fibre',
    256,
    256,
    (c) => {
      const r = rng(13)
      c.fillStyle = '#ececec'
      c.fillRect(0, 0, 256, 256)
      for (let i = 0; i < 2600; i++) {
        c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.08)'
        c.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2)
      }
    },
    true,
  )

/** Fine horizontal brushing for the gold / brass. */
export const brushedTexture = () =>
  canvasTexture(
    'detail:brushed',
    256,
    256,
    (c) => {
      const r = rng(17)
      c.fillStyle = '#ededed'
      c.fillRect(0, 0, 256, 256)
      for (let y = 0; y < 256; y++) {
        c.fillStyle = r() > 0.5 ? `rgba(255,255,255,${r() * 0.14})` : `rgba(0,0,0,${r() * 0.12})`
        c.fillRect(0, y, 256, 1)
      }
    },
    true,
  )
