import { Divide, Minus, Percent, Plus, Shuffle, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { MAX_LEVEL } from '../../core/types'
import type { ModeId, OperationId } from '../../core/types'

export { MAX_LEVEL }
export const GAME_ID = 'mental-math'
export const ROUND_LENGTH = 15
/** Minimum fraction correct to pass a round (14/15). */
export const PASS_ACCURACY = 0.9
export const PASSES_TO_LEVEL_UP = 2
/** 100% accuracy AND avg time under this fraction of target => skip +2 levels. */
export const SKIP_TIME_RATIO = 0.6
export const SKIP_LEVELS = 2

export interface OperationMeta<T extends ModeId = OperationId> {
  id: T
  name: string
  symbol: string
  blurb: string
  icon: LucideIcon
  /** Accent color for subtle per-operation tinting */
  hue: string
  /** Keyboard shortcut (lowercase) on the dashboard / progress filters */
  key: string
}

export const OPERATIONS: OperationMeta[] = [
  {
    id: 'add',
    name: 'Addition',
    symbol: '+',
    blurb: 'Sums, totals, carry chains',
    icon: Plus,
    hue: '#34d399',
    key: 'a',
  },
  {
    id: 'sub',
    name: 'Subtraction',
    symbol: '−',
    blurb: 'Differences, deltas, borrowing',
    icon: Minus,
    hue: '#60a5fa',
    key: 's',
  },
  {
    id: 'mul',
    name: 'Multiplication',
    symbol: '×',
    blurb: 'Tables, scaling, 2-digit products',
    icon: X,
    hue: '#f59e0b',
    key: 'm',
  },
  {
    id: 'div',
    name: 'Division',
    symbol: '÷',
    blurb: 'Clean quotients, splits, unit rates',
    icon: Divide,
    hue: '#c084fc',
    key: 'd',
  },
  {
    id: 'pct',
    name: 'Percentages',
    symbol: '%',
    blurb: 'Discounts, growth, error rates',
    icon: Percent,
    hue: '#fb7185',
    key: 'p',
  },
]

export const MIX_META: OperationMeta<'mix'> = {
  id: 'mix',
  name: 'Random',
  symbol: '∗',
  blurb: 'All five mixed, each at your level',
  icon: Shuffle,
  hue: '#7c8cff',
  key: 'r',
}

export const OPERATION_BY_ID: Record<OperationId, OperationMeta> = Object.fromEntries(
  OPERATIONS.map((o) => [o.id, o]),
) as Record<OperationId, OperationMeta>

export const MODE_BY_ID: Record<ModeId, OperationMeta<ModeId>> = {
  ...OPERATION_BY_ID,
  mix: MIX_META,
}

/** 10 tiers of 5 levels each (50 levels). */
export const TIER_NAMES = [
  'Warmup',
  'Foundation',
  'Fluency',
  'Rhythm',
  'Velocity',
  'Precision',
  'Agility',
  'Mastery',
  'Virtuoso',
  'Savant',
] as const

const LEVELS_PER_TIER = MAX_LEVEL / TIER_NAMES.length

export function tierIndex(level: number): number {
  return Math.min(TIER_NAMES.length - 1, Math.max(0, Math.ceil(level / LEVELS_PER_TIER) - 1))
}

export function tierName(level: number): string {
  return TIER_NAMES[tierIndex(level)]
}

export function clampLevel(level: number): number {
  return Math.min(MAX_LEVEL, Math.max(1, Math.round(level)))
}

/**
 * The generator works on a 1..100 "difficulty" scale (so ranges can slide
 * smoothly). Level 1..MAX_LEVEL is stretched across it.
 */
export function toDifficulty(level: number): number {
  const l = clampLevel(level)
  return Math.round(1 + ((l - 1) * 99) / (MAX_LEVEL - 1))
}

export type BandId = 'A' | 'B' | 'C' | 'D' | 'E'

export interface Band {
  id: BandId
  /** Difficulty range (1..100) */
  from: number
  to: number
  /** Base target seconds per question */
  target: number
}

export const BANDS: Band[] = [
  { id: 'A', from: 1, to: 8, target: 4.0 },
  { id: 'B', from: 9, to: 30, target: 3.5 },
  { id: 'C', from: 31, to: 55, target: 3.2 },
  { id: 'D', from: 56, to: 80, target: 3.0 },
  { id: 'E', from: 81, to: 100, target: 2.8 },
]

export function bandOfDifficulty(diff: number): Band {
  return BANDS.find((b) => diff >= b.from && diff <= b.to) ?? BANDS[BANDS.length - 1]
}

export function bandOf(level: number): Band {
  return bandOfDifficulty(toDifficulty(level))
}

/**
 * Extra thinking time per operation and band (A..E multipliers on the base
 * target). Two-digit x two-digit in 2.8s is not humanly realistic, so the
 * heavier operations get more room at the top. Set everything to 1 to get the
 * original flat targets back.
 */
const TIME_FACTORS: Record<OperationId, readonly [number, number, number, number, number]> = {
  add: [1, 1, 1, 1.1, 1.3],
  sub: [1, 1, 1, 1.1, 1.3],
  mul: [1, 1, 1.2, 1.5, 2.2],
  div: [1, 1, 1.2, 1.4, 2.0],
  pct: [1, 1.1, 1.3, 1.6, 1.8],
}

/** Target seconds per question for an operation at a level. */
export function targetTimeFor(operation: OperationId, level: number): number {
  const band = bandOf(level)
  const idx = BANDS.indexOf(band)
  return Math.round(band.target * TIME_FACTORS[operation][idx] * 10) / 10
}
