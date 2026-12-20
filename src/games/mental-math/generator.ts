import type { OperationId } from '../../core/types'
import { bandOfDifficulty, clampLevel, ROUND_LENGTH, toDifficulty } from './config'

export interface Question {
  id: string
  operation: OperationId
  /** Level (1..MAX_LEVEL) this question was generated at */
  level: number
  /** Full text shown to the player, e.g. "6 + 7 = ?" or "? + 18 = 45" */
  prompt: string
  answer: number
  /** Exactly 4 unique options, shuffled */
  options: number[]
  correctIndex: number
  /** Optional suffix appended to each option (e.g. "%") */
  unit?: string
}

interface Draft {
  prompt: string
  answer: number
  /** Op-specific plausible mistakes (e.g. (a±1)*b) */
  near?: number[]
  unit?: string
}

const OPS: OperationId[] = ['add', 'sub', 'mul', 'div', 'pct']

// ---------- helpers ----------

const rnd = (min: number, max: number): number => {
  const lo = Math.ceil(Math.min(min, max))
  const hi = Math.floor(Math.max(min, max))
  return Math.floor(Math.random() * (hi - lo + 1)) + lo
}

const pick = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)]

const chance = (p: number): boolean => Math.random() < p

/** Linear interpolation of [outA, outB] as difficulty moves across [lo, hi]. */
const scale = (diff: number, lo: number, hi: number, outA: number, outB: number): number => {
  const t = Math.min(1, Math.max(0, (diff - lo) / (hi - lo)))
  return Math.round(outA + (outB - outA) * t)
}

function shuffle<T>(arr: readonly T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))

// ---------- distractors ----------

/**
 * 3 plausible wrong answers + the right one, shuffled.
 * Pulls from op-specific near-misses first, then off-by-1/2 and place-value (±10) slips.
 */
export function buildOptions(
  answer: number,
  near: number[] = [],
  allowNegative = false,
): { options: number[]; correctIndex: number } {
  const valid = (n: number) =>
    Number.isInteger(n) && n !== answer && (allowNegative || n >= 0)

  const nearPool = shuffle([...new Set(near.filter(valid))])
  const deltas = answer < 10 ? [1, -1, 2, -2, 3, -3] : [1, -1, 2, -2, 10, -10]
  const genericPool = shuffle(deltas.map((d) => answer + d).filter(valid))

  const chosen = new Set<number>()
  if (nearPool.length > 0) chosen.add(nearPool[0])
  for (const g of genericPool) {
    if (chosen.size >= 3) break
    chosen.add(g)
  }
  for (const n of nearPool) {
    if (chosen.size >= 3) break
    chosen.add(n)
  }
  // Fallback for tiny answers where candidates ran out
  let step = 3
  while (chosen.size < 3 && step < 500) {
    for (const s of [1, -1]) {
      const v = answer + s * step
      if (chosen.size < 3 && valid(v)) chosen.add(v)
    }
    step++
  }

  const options = shuffle([answer, ...chosen])
  return { options, correctIndex: options.indexOf(answer) }
}

const mulNear = (a: number, b: number): number[] => [
  (a + 1) * b,
  (a - 1) * b,
  a * (b + 1),
  a * (b - 1),
]

/*
 * Every generator below receives `diff` (1..100). Inside a band, BOTH the
 * lower and upper bounds slide upward, so easy questions drop out as you level
 * up instead of staying in the pool forever.
 */

// ---------- addition ----------

function genAdd(diff: number): Draft {
  const band = bandOfDifficulty(diff).id
  if (band === 'A') {
    if (diff >= 4 && chance(0.25)) {
      const a = rnd(1, 9) * 10
      const b = rnd(1, 9) * 10
      return { prompt: `${a} + ${b} = ?`, answer: a + b }
    }
    const hi = scale(diff, 1, 8, 5, 9)
    const lo = scale(diff, 1, 8, 2, 5)
    const a = rnd(lo, hi)
    const b = rnd(lo, hi)
    return { prompt: `${a} + ${b} = ?`, answer: a + b }
  }
  if (band === 'B') {
    const a = rnd(scale(diff, 9, 30, 12, 40), scale(diff, 9, 30, 40, 95))
    if (diff >= 22 && chance(0.25)) {
      const b = rnd(2, 5) * 10
      return { prompt: `${a} + ${b} = ?`, answer: a + b }
    }
    const u = a % 10
    const carryP = scale(diff, 9, 30, 40, 85) / 100
    const b = u > 0 && chance(carryP) ? rnd(Math.max(2, 10 - u), 9) : rnd(2, 9)
    return { prompt: `${a} + ${b} = ?`, answer: a + b }
  }
  if (band === 'C') {
    const lo = scale(diff, 31, 55, 11, 35)
    const hi = scale(diff, 31, 55, 49, 99)
    const a = rnd(lo, hi)
    const b = rnd(lo, hi)
    return { prompt: `${a} + ${b} = ?`, answer: a + b }
  }
  if (band === 'D') {
    const r = Math.random()
    if (r < 0.35) {
      const a = rnd(scale(diff, 56, 80, 101, 300), scale(diff, 56, 80, 400, 999))
      const b = rnd(11, 99)
      return { prompt: `${a} + ${b} = ?`, answer: a + b, near: [a + b + 100, a + b - 100] }
    }
    if (r < 0.65) {
      const lo = scale(diff, 56, 80, 11, 25)
      const hi = scale(diff, 56, 80, 49, 89)
      const x = rnd(lo, hi)
      const y = rnd(lo, hi)
      const z = rnd(3, 9)
      return { prompt: `${x} + ${y} + ${z} = ?`, answer: x + y + z }
    }
    const x = rnd(11, 99)
    const b = rnd(11, 99)
    return { prompt: `? + ${b} = ${x + b}`, answer: x }
  }
  // E
  const r = Math.random()
  if (r < 0.4) {
    const a = rnd(100, 899)
    const b = rnd(100, 899)
    return { prompt: `${a} + ${b} = ?`, answer: a + b, near: [a + b + 100, a + b - 100] }
  }
  if (r < 0.7) {
    const a = rnd(100, 600)
    const b = rnd(21, 99)
    const c = rnd(11, 99)
    return { prompt: `${a} + ${b} + ${c} = ?`, answer: a + b + c }
  }
  const x = rnd(101, 899)
  const b = rnd(21, 499)
  return { prompt: `? + ${b} = ${x + b}`, answer: x, near: [x + 100, x - 100] }
}

// ---------- subtraction ----------

function genSub(diff: number): Draft {
  const band = bandOfDifficulty(diff).id
  if (band === 'A') {
    if (diff >= 4 && chance(0.25)) {
      const a = rnd(3, 10) * 10
      const b = rnd(1, a / 10 - 1) * 10
      return { prompt: `${a} − ${b} = ?`, answer: a - b }
    }
    const hi = scale(diff, 1, 8, 8, 18)
    const a = rnd(scale(diff, 1, 8, 4, 11), hi)
    const b = rnd(scale(diff, 1, 8, 1, 3), Math.min(9, a - 1))
    return { prompt: `${a} − ${b} = ?`, answer: a - b }
  }
  if (band === 'B') {
    const a = rnd(scale(diff, 9, 30, 21, 40), scale(diff, 9, 30, 50, 99))
    if (diff >= 22 && chance(0.3)) {
      const tensMax = Math.max(2, Math.min(5, Math.floor((a - 5) / 10)))
      const b = rnd(2, tensMax) * 10
      return { prompt: `${a} − ${b} = ?`, answer: a - b }
    }
    const u = a % 10
    const borrowP = scale(diff, 9, 30, 40, 85) / 100
    const b = u < 8 && chance(borrowP) ? rnd(u + 1, 9) : rnd(2, 9)
    return { prompt: `${a} − ${b} = ?`, answer: a - b }
  }
  if (band === 'C') {
    const a = rnd(scale(diff, 31, 55, 30, 55), scale(diff, 31, 55, 70, 99))
    const b = rnd(scale(diff, 31, 55, 11, 20), a - 5)
    return { prompt: `${a} − ${b} = ?`, answer: a - b }
  }
  if (band === 'D') {
    const r = Math.random()
    if (r < 0.35) {
      const a = rnd(scale(diff, 56, 80, 101, 300), scale(diff, 56, 80, 400, 999))
      const b = rnd(11, 99)
      return { prompt: `${a} − ${b} = ?`, answer: a - b, near: [a - b + 100, a - b - 100] }
    }
    if (r < 0.65) {
      const x = rnd(80, 250)
      const y = rnd(11, 50)
      const z = rnd(3, 9)
      return { prompt: `${x} − ${y} − ${z} = ?`, answer: x - y - z }
    }
    const a = rnd(40, 150)
    const res = rnd(11, a - 11)
    const b = a - res
    return chance(0.5)
      ? { prompt: `? − ${b} = ${res}`, answer: a }
      : { prompt: `${a} − ? = ${res}`, answer: b }
  }
  // E
  const r = Math.random()
  if (r < 0.35) {
    const a = rnd(300, 999)
    const b = rnd(100, a - 50)
    return { prompt: `${a} − ${b} = ?`, answer: a - b, near: [a - b + 100, a - b - 100] }
  }
  if (r < 0.65) {
    const a = rnd(2, 9) * 100 + rnd(0, 2)
    const b = rnd(21, 99)
    return { prompt: `${a} − ${b} = ?`, answer: a - b, near: [a - b + 100, a - b - 100] }
  }
  if (r < 0.85) {
    const a = rnd(300, 900)
    const b = rnd(21, 99)
    const c = rnd(11, 99)
    return { prompt: `${a} − ${b} − ${c} = ?`, answer: a - b - c }
  }
  const a = rnd(300, 999)
  const res = rnd(100, a - 100)
  const b = a - res
  return { prompt: `? − ${b} = ${res}`, answer: a, near: [a + 100, a - 100] }
}

// ---------- multiplication ----------

function genMul(diff: number): Draft {
  const band = bandOfDifficulty(diff).id
  if (band === 'A') {
    if (diff >= 4 && chance(0.25)) {
      const a = rnd(2, 9)
      const m = pick([10, 5])
      return { prompt: `${a} × ${m} = ?`, answer: a * m, near: mulNear(a, m) }
    }
    const hi = scale(diff, 1, 8, 5, 9)
    const lo = scale(diff, 1, 8, 2, 4)
    const a = rnd(lo, hi)
    const b = rnd(lo, hi)
    return { prompt: `${a} × ${b} = ?`, answer: a * b, near: mulNear(a, b) }
  }
  if (band === 'B') {
    if (diff >= 22 && chance(0.3)) {
      const a = rnd(13, 25)
      const b = rnd(3, 5)
      return { prompt: `${a} × ${b} = ?`, answer: a * b, near: mulNear(a, b) }
    }
    const a = rnd(scale(diff, 9, 30, 3, 6), 12)
    const b = rnd(scale(diff, 9, 30, 4, 7), 12)
    return { prompt: `${a} × ${b} = ?`, answer: a * b, near: mulNear(a, b) }
  }
  if (band === 'C') {
    const a = rnd(scale(diff, 31, 55, 12, 25), scale(diff, 31, 55, 40, 99))
    const b = rnd(scale(diff, 31, 55, 3, 5), scale(diff, 31, 55, 6, 9))
    return { prompt: `${a} × ${b} = ?`, answer: a * b, near: mulNear(a, b) }
  }
  if (band === 'D') {
    const r = Math.random()
    if (r < 0.35) {
      const a = rnd(60, 99)
      const b = rnd(6, 9)
      return { prompt: `${a} × ${b} = ?`, answer: a * b, near: mulNear(a, b) }
    }
    if (r < 0.55) {
      const a = pick([11, 12, 15, 25])
      const b = rnd(13, 49)
      return { prompt: `${a} × ${b} = ?`, answer: a * b, near: mulNear(a, b) }
    }
    if (r < 0.75) {
      const a = rnd(11, 39) * 10
      const b = rnd(3, 9)
      return { prompt: `${a} × ${b} = ?`, answer: a * b, near: mulNear(a, b) }
    }
    const a = rnd(6, 19)
    const b = rnd(4, 9)
    return { prompt: `? × ${b} = ${a * b}`, answer: a }
  }
  // E
  const r = Math.random()
  if (r < 0.7) {
    const a = rnd(12, scale(diff, 81, 100, 60, 99))
    const b = rnd(11, scale(diff, 81, 100, 19, 47))
    return { prompt: `${a} × ${b} = ?`, answer: a * b, near: mulNear(a, b) }
  }
  if (r < 0.85) {
    const a = rnd(120, 499)
    const b = rnd(3, 9)
    return { prompt: `${a} × ${b} = ?`, answer: a * b, near: mulNear(a, b) }
  }
  const a = rnd(12, 29)
  const b = rnd(11, 19)
  return { prompt: `? × ${b} = ${a * b}`, answer: a }
}

// ---------- division ----------

function genDiv(diff: number): Draft {
  const band = bandOfDifficulty(diff).id
  const quotientNear = (q: number) => [q + 1, q - 1, q + 2]
  if (band === 'A') {
    const hi = scale(diff, 1, 8, 5, 9)
    const lo = scale(diff, 1, 8, 2, 4)
    const dv = rnd(lo, hi)
    const q = rnd(lo, hi)
    return { prompt: `${dv * q} ÷ ${dv} = ?`, answer: q, near: quotientNear(q) }
  }
  if (band === 'B') {
    const lo = scale(diff, 9, 30, 3, 6)
    const hi = scale(diff, 9, 30, 9, 12)
    const dv = rnd(lo, hi)
    const q = rnd(lo, hi)
    return { prompt: `${dv * q} ÷ ${dv} = ?`, answer: q, near: quotientNear(q) }
  }
  if (band === 'C') {
    const dv = rnd(3, 9)
    const qLo = scale(diff, 31, 55, 12, 30)
    const qMax = Math.min(scale(diff, 31, 55, 50, 111), Math.floor(999 / dv))
    const q = rnd(qLo, qMax)
    return { prompt: `${dv * q} ÷ ${dv} = ?`, answer: q, near: quotientNear(q) }
  }
  if (band === 'D') {
    const r = Math.random()
    if (r < 0.5) {
      const dv = rnd(11, 25)
      const q = rnd(8, 30)
      return { prompt: `${dv * q} ÷ ${dv} = ?`, answer: q, near: quotientNear(q) }
    }
    if (r < 0.75) {
      const dv = rnd(3, 15)
      const q = rnd(4, 25)
      return { prompt: `${dv * q} ÷ ? = ${q}`, answer: dv }
    }
    const dv = rnd(3, 9)
    const q = rnd(6, 30)
    return { prompt: `? ÷ ${dv} = ${q}`, answer: dv * q, near: [(q + 1) * dv, (q - 1) * dv] }
  }
  // E
  if (chance(0.25)) {
    const dv = rnd(11, 25)
    const q = rnd(11, 40)
    return { prompt: `? ÷ ${dv} = ${q}`, answer: dv * q, near: [(q + 1) * dv, (q - 1) * dv] }
  }
  const dv = rnd(12, scale(diff, 81, 100, 30, 49))
  const q = rnd(12, scale(diff, 81, 100, 40, 75))
  return { prompt: `${dv * q} ÷ ${dv} = ?`, answer: q, near: quotientNear(q) }
}

// ---------- percentages ----------

/** A whole number N in [lo, hi] such that N * p / 100 is an integer. */
function wholeFor(p: number, lo: number, hi: number): number {
  const step = 100 / gcd(p, 100)
  const kLo = Math.max(1, Math.ceil(lo / step))
  const kHi = Math.max(kLo, Math.floor(hi / step))
  return step * rnd(kLo, kHi)
}

function pctNear(n: number, p: number): number[] {
  const ans = (n * p) / 100
  const out: number[] = [ans * 10]
  if (Number.isInteger(ans / 10)) out.push(ans / 10)
  const lowP = (n * (p - 5)) / 100
  const highP = (n * (p + 5)) / 100
  if (p > 5 && Number.isInteger(lowP)) out.push(lowP)
  if (Number.isInteger(highP)) out.push(highP)
  return out
}

function genPct(diff: number): Draft {
  const band = bandOfDifficulty(diff).id
  const ofDraft = (p: number, lo: number, hi: number): Draft => {
    const n = wholeFor(p, lo, hi)
    return { prompt: `${p}% of ${n} = ?`, answer: (n * p) / 100, near: pctNear(n, p) }
  }
  const growth = (p: number, lo: number, hi: number): Draft => {
    const n = wholeFor(p, lo, hi)
    const delta = (n * p) / 100
    return { prompt: `${n} increased by ${p}% = ?`, answer: n + delta, near: [delta, n - delta] }
  }
  const discount = (p: number, lo: number, hi: number): Draft => {
    const n = wholeFor(p, lo, hi)
    const off = (n * p) / 100
    return { prompt: `${p}% off ${n} = ?`, answer: n - off, near: [off, n + off] }
  }
  const ratio = (p: number, lo: number, hi: number): Draft => {
    const n = wholeFor(p, lo, hi)
    const part = (n * p) / 100
    return {
      prompt: `${part} is what % of ${n}?`,
      answer: p,
      near: [p + 5, p - 5, 100 - p],
      unit: '%',
    }
  }

  if (band === 'A') {
    const p = pick([10, 50])
    return ofDraft(p, scale(diff, 1, 8, 10, 30), scale(diff, 1, 8, 60, 100))
  }
  if (band === 'B') {
    const p = pick([5, 10, 20, 25, 50])
    return ofDraft(p, scale(diff, 9, 30, 20, 60), scale(diff, 9, 30, 200, 400))
  }
  if (band === 'C') {
    const p = pick([15, 15, 30, 30, 75, 75, 40, 60, 20, 25])
    return ofDraft(p, scale(diff, 31, 55, 20, 100), scale(diff, 31, 55, 300, 600))
  }
  if (band === 'D') {
    const hi = scale(diff, 56, 80, 300, 500)
    const r = Math.random()
    if (r < 0.4) return ofDraft(pick([12, 18, 35, 45, 15, 65, 85, 8, 16, 24]), 100, hi)
    if (r < 0.65) return growth(pick([10, 15, 20, 25, 30, 50]), 40, hi)
    if (r < 0.85) return discount(pick([10, 15, 20, 25, 30, 40]), 40, hi)
    return ratio(pick([5, 10, 20, 25, 40, 50, 60, 75]), 40, hi)
  }
  // E
  const hi = scale(diff, 81, 100, 600, 900)
  const r = Math.random()
  if (r < 0.4)
    return ofDraft(pick([7, 13, 17, 22, 28, 35, 45, 65, 85, 12, 18, 32, 48, 55, 95]), 100, hi)
  if (r < 0.6) return growth(pick([12, 15, 18, 35, 45]), 100, hi)
  if (r < 0.8) return discount(pick([12, 15, 35, 45, 65]), 100, hi)
  return ratio(pick([12, 15, 35, 45, 65, 85]), 100, hi)
}

// ---------- public API ----------

const GENERATORS: Record<OperationId, (diff: number) => Draft> = {
  add: genAdd,
  sub: genSub,
  mul: genMul,
  div: genDiv,
  pct: genPct,
}

let counter = 0

export function generateQuestion(operation: OperationId, level: number): Question {
  const lvl = clampLevel(level)
  const draft = GENERATORS[operation](toDifficulty(lvl))
  const { options, correctIndex } = buildOptions(draft.answer, draft.near ?? [])
  counter += 1
  return {
    id: `q${counter}`,
    operation,
    level: lvl,
    prompt: draft.prompt,
    answer: draft.answer,
    options,
    correctIndex,
    unit: draft.unit,
  }
}

/** A full single-operation round with no repeated prompts. */
export function generateRound(
  operation: OperationId,
  level: number,
  count: number = ROUND_LENGTH,
): Question[] {
  const seen = new Set<string>()
  const out: Question[] = []
  while (out.length < count) {
    let q = generateQuestion(operation, level)
    let tries = 0
    while (seen.has(q.prompt) && tries < 200) {
      q = generateQuestion(operation, level)
      tries++
    }
    seen.add(q.prompt)
    out.push(q)
  }
  return out
}

/**
 * Random mode: all five operations evenly mixed, each question generated at
 * the player's current level for that operation. No two neighbours share an
 * operation when it can be avoided.
 */
export function generateMixRound(
  levels: Record<OperationId, number>,
  count: number = ROUND_LENGTH,
): Question[] {
  const slots: OperationId[] = Array.from({ length: count }, (_, i) => OPS[i % OPS.length])
  let order = shuffle(slots)
  for (let attempt = 0; attempt < 60; attempt++) {
    if (order.every((op, i) => i === 0 || op !== order[i - 1])) break
    order = shuffle(slots)
  }

  const seen = new Set<string>()
  return order.map((op) => {
    let q = generateQuestion(op, levels[op])
    let tries = 0
    while (seen.has(q.prompt) && tries < 200) {
      q = generateQuestion(op, levels[op])
      tries++
    }
    seen.add(q.prompt)
    return q
  })
}
