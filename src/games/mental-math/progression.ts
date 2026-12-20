import type { OperationProgress } from '../../core/types'
import {
  MAX_LEVEL,
  PASSES_TO_LEVEL_UP,
  PASS_ACCURACY,
  SKIP_LEVELS,
  SKIP_TIME_RATIO,
} from './config'

export interface RoundInput {
  /** Level that was played */
  level: number
  /** Stored progress for the operation (level = highest unlocked) */
  progress: OperationProgress
  correct: number
  total: number
  /** Average seconds per question across the round */
  avgTime: number
  /** Target seconds per question for this round */
  targetTime: number
  /** Practice rounds (e.g. Random mode) never move progression */
  practice?: boolean
}

export interface RoundEvaluation {
  accuracy: number
  avgTime: number
  targetTime: number
  /** Met the accuracy + speed bar this round */
  passed: boolean
  /** Round was played on the frontier level, so it can move progression */
  counted: boolean
  skipped: boolean
  leveledUp: boolean
  /** Progress to persist */
  next: OperationProgress
}

/** Minimum correct answers to hit the accuracy bar (14 of 15 at 90%). */
export function minCorrectToPass(total: number): number {
  return Math.ceil(total * PASS_ACCURACY - 1e-9)
}

export function evaluateRound(input: RoundInput): RoundEvaluation {
  const { level, progress, correct, total, avgTime, targetTime, practice } = input
  const accuracy = total > 0 ? correct / total : 0

  const passed = correct >= minCorrectToPass(total) && avgTime <= targetTime
  const perfectAndFast = correct === total && avgTime < SKIP_TIME_RATIO * targetTime

  // Replaying an already-unlocked level (or a Random round) is free practice.
  const counted = !practice && level === progress.level
  if (!counted) {
    return {
      accuracy,
      avgTime,
      targetTime,
      passed,
      counted: false,
      skipped: false,
      leveledUp: false,
      next: progress,
    }
  }

  // Already at the cap: track mastery dots but nothing to unlock.
  if (level >= MAX_LEVEL) {
    return {
      accuracy,
      avgTime,
      targetTime,
      passed,
      counted: true,
      skipped: false,
      leveledUp: false,
      next: {
        level: MAX_LEVEL,
        passes: passed ? Math.min(progress.passes + 1, PASSES_TO_LEVEL_UP) : 0,
      },
    }
  }

  // Placement skip: flawless and well under target => jump ahead.
  if (perfectAndFast) {
    const newLevel = Math.min(MAX_LEVEL, level + SKIP_LEVELS)
    return {
      accuracy,
      avgTime,
      targetTime,
      passed: true,
      counted: true,
      skipped: true,
      leveledUp: newLevel > level,
      next: { level: newLevel, passes: 0 },
    }
  }

  if (passed) {
    const passes = progress.passes + 1
    if (passes >= PASSES_TO_LEVEL_UP) {
      return {
        accuracy,
        avgTime,
        targetTime,
        passed: true,
        counted: true,
        skipped: false,
        leveledUp: true,
        next: { level: level + 1, passes: 0 },
      }
    }
    return {
      accuracy,
      avgTime,
      targetTime,
      passed: true,
      counted: true,
      skipped: false,
      leveledUp: false,
      next: { level, passes },
    }
  }

  // Failed round breaks the "consecutive" requirement.
  return {
    accuracy,
    avgTime,
    targetTime,
    passed: false,
    counted: true,
    skipped: false,
    leveledUp: false,
    next: { level, passes: 0 },
  }
}
