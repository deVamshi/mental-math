import type { ComponentType } from 'react'

export type OperationId = 'add' | 'sub' | 'mul' | 'div' | 'pct'

/** A playable mode: one of the 5 operations, or the mixed "Random" mode. */
export type ModeId = OperationId | 'mix'

export type ThemeMode = 'dark' | 'light'

/** Highest level an operation can reach. */
export const MAX_LEVEL = 50

/** One finished round, persisted in the shared stats history. */
export interface SessionResult {
  id: string
  /** ISO timestamp */
  date: string
  /** Which game module produced this result (future games share the store). */
  gameId: string
  operation: ModeId
  level: number
  total: number
  correct: number
  /** 0..100 */
  accuracy: number
  /** Average seconds per question */
  avgTime: number
  targetTime: number
  passed: boolean
  leveledUp: boolean
  skipped: boolean
  /** Longest consecutive-correct streak inside the round */
  bestCombo: number
}

export interface OperationProgress {
  /** Highest unlocked level (1..MAX_LEVEL) */
  level: number
  /** Consecutive passing rounds at the current level (0 or 1) */
  passes: number
}

/** What a game module must provide so the shell can mount it. */
export interface GameModule {
  id: string
  title: string
  description: string
  Component: ComponentType
}
