import * as THREE from 'three'
import { PALETTE } from '../config'
import type { Book } from '../data/books'

const cache = new Map<string, THREE.CanvasTexture>()
const DISPLAY = '"Space Grotesk", "Arial Black", sans-serif'
const BODY = 'Georgia, "Times New Roman", serif'

function canvasTexture(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  let t = cache.get(key)
  if (t) return t
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  cache.set(key, t)
  return t
}

const isLight = (hex: string) => {
  const c = new THREE.Color(hex) // linear RGB
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b > 0.3
}
const inkOn = (hex: string) => (isLight(hex) ? PALETTE.ink : PALETTE.paper)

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

export function spineTexture(book: Book) {
  return canvasTexture(`spine:${book.id}`, 64, 448, (c) => {
    c.fillStyle = book.spineColor
    c.fillRect(0, 0, 64, 448)
    const fg = inkOn(book.spineColor)
    c.fillStyle = fg
    c.fillRect(0, 28, 64, 5)
    c.fillRect(0, 415, 64, 5)
    c.save()
    c.translate(32, 224)
    c.rotate(Math.PI / 2)
    let size = 30
    c.font = `700 ${size}px ${DISPLAY}`
    const title = book.title.toUpperCase()
    while (c.measureText(title).width > 340 && size > 14) c.font = `700 ${--size}px ${DISPLAY}`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(title, 0, 2)
    c.restore()
  })
}

export function coverTexture(book: Book) {
  return canvasTexture(`cover:${book.id}`, 512, 704, (c) => {
    const fg = inkOn(book.spineColor)
    c.fillStyle = book.spineColor
    c.fillRect(0, 0, 512, 704)
    // halftone corner, the comic-book touch
    c.fillStyle = 'rgba(0,0,0,0.18)'
    for (let y = 0; y < 260; y += 16)
      for (let x = 0; x < 260; x += 16) {
        const r = Math.max(0, 6 - (x + y) / 60)
        c.beginPath()
        c.arc(512 - x, 704 - y, r, 0, Math.PI * 2)
        c.fill()
      }
    c.strokeStyle = fg
    c.lineWidth = 6
    c.strokeRect(28, 28, 456, 648)
    c.lineWidth = 2
    c.strokeRect(42, 42, 428, 620)
    c.fillStyle = fg
    c.textAlign = 'center'
    c.font = `700 58px ${DISPLAY}`
    const lines = wrap(c, book.title.toUpperCase(), 380)
    lines.forEach((l, i) => c.fillText(l, 256, 200 + i * 68 - (lines.length - 1) * 30))
    c.font = `italic 28px ${BODY}`
    c.fillText(book.author, 256, 600)
  })
}

const PAGE_W = 512
const PAGE_H = 704

export const blankTexture = () =>
  canvasTexture('blank', 8, 8, (c) => {
    c.fillStyle = PALETTE.paper
    c.fillRect(0, 0, 8, 8)
  })

/** Page `index` of a book (blank past the end). */
export function pageTexture(book: Book, index: number) {
  if (index >= book.pages.length) return blankTexture()
  return canvasTexture(`page:${book.id}:${index}`, PAGE_W, PAGE_H, (c) => {
    c.fillStyle = PALETTE.paper
    c.fillRect(0, 0, PAGE_W, PAGE_H)
    c.fillStyle = PALETTE.ink
    c.textAlign = 'center'
    if (index === 0) {
      c.font = `700 42px ${DISPLAY}`
      wrap(c, book.title.toUpperCase(), 400).forEach((l, i) => c.fillText(l, PAGE_W / 2, 230 + i * 52))
      c.font = `italic 26px ${BODY}`
      c.fillText(book.author, PAGE_W / 2, 440)
      c.fillStyle = PALETTE.gold
      c.fillRect(PAGE_W / 2 - 40, 470, 80, 6)
      c.fillStyle = PALETTE.ink
      c.font = `600 16px ${DISPLAY}`
      c.fillText("DAN'S BOOK NOOK", PAGE_W / 2, PAGE_H - 50)
      return
    }
    c.font = `24px ${BODY}`
    c.textAlign = 'left'
    wrap(c, book.pages[index], PAGE_W - 110).forEach((l, i) => c.fillText(l, 55, 80 + i * 36))
    c.textAlign = 'center'
    c.font = `20px ${BODY}`
    c.fillText(String(index), PAGE_W / 2, PAGE_H - 36)
  })
}
