// Run with: npm test   (Node's built-in runner, no extra deps)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { tick, type RefreshState } from './refreshTimer.ts'

const cfg = { warningMs: 30_000 }
const run = (s: RefreshState, n: number, reading = false, hidden = false) => {
  let r = { ...s, reload: false }
  for (let i = 0; i < n && !r.reload; i++) r = tick(r, { dt: 1000, hidden, reading }, cfg)
  return r
}

test('counts down, warns, then reloads', () => {
  const warned = run({ remaining: 5000, warning: null }, 5)
  assert.equal(warned.warning, 30_000)
  assert.equal(run(warned, 30).reload, true)
})

test('pauses while the tab is hidden', () => {
  assert.equal(run({ remaining: 5000, warning: null }, 100, false, true).remaining, 5000)
})

test('never reloads while reading; resumes after the book closes', () => {
  const reading = run({ remaining: 1000, warning: null }, 600, true)
  assert.equal(reading.reload, false)
  assert.equal(reading.warning, null)
  assert.equal(run(reading, 1).warning, 30_000)
})

test('opening a book during the warning cancels it', () => {
  const r = tick({ remaining: 0, warning: 10_000 }, { dt: 1000, hidden: false, reading: true }, cfg)
  assert.deepEqual(r, { remaining: 0, warning: null, reload: false })
})

test('ignores huge background gaps', () => {
  const r = tick({ remaining: 60_000, warning: null }, { dt: 3_000_000, hidden: false, reading: false }, cfg)
  assert.equal(r.remaining, 58_000)
})
