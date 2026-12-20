import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { MAX_LEVEL } from '../types'
import type {
  OperationId,
  OperationProgress,
  SessionResult,
  ThemeMode,
} from '../types'

export const OPERATION_IDS: OperationId[] = ['add', 'sub', 'mul', 'div', 'pct']
export const DAILY_GOAL = 3
const MAX_SESSIONS = 500

export function dayKey(d: Date = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function yesterdayKey(): string {
  const d = new Date()
  d.setDate(d.getDate() - 1)
  return dayKey(d)
}

interface ProgressState {
  progress: Record<OperationId, OperationProgress>
  sessions: SessionResult[]
  settings: { muted: boolean; theme: ThemeMode }
  streak: { count: number; lastDay: string | null }
  daily: { day: string; rounds: number }
  bestCombo: number

  /**
   * Persist a finished round. `next` is the already-computed progression
   * outcome; omit it for practice rounds (Random mode).
   */
  commitSession: (session: SessionResult, next?: OperationProgress) => void
  toggleMute: () => void
  toggleTheme: () => void
  resetAll: () => void
}

const initialProgress = (): Record<OperationId, OperationProgress> => ({
  add: { level: 1, passes: 0 },
  sub: { level: 1, passes: 0 },
  mul: { level: 1, passes: 0 },
  div: { level: 1, passes: 0 },
  pct: { level: 1, passes: 0 },
})

export const useProgressStore = create<ProgressState>()(
  persist(
    (set) => ({
      progress: initialProgress(),
      sessions: [],
      settings: { muted: false, theme: 'dark' },
      streak: { count: 0, lastDay: null },
      daily: { day: dayKey(), rounds: 0 },
      bestCombo: 0,

      commitSession: (session, next) =>
        set((s) => {
          const today = dayKey()

          let streak = s.streak
          if (streak.lastDay !== today) {
            streak = {
              count: streak.lastDay === yesterdayKey() ? streak.count + 1 : 1,
              lastDay: today,
            }
          }

          const daily =
            s.daily.day === today
              ? { day: today, rounds: s.daily.rounds + 1 }
              : { day: today, rounds: 1 }

          const op = session.operation
          const progress =
            next && op !== 'mix' ? { ...s.progress, [op]: next } : s.progress

          return {
            progress,
            sessions: [...s.sessions, session].slice(-MAX_SESSIONS),
            streak,
            daily,
            bestCombo: Math.max(s.bestCombo, session.bestCombo),
          }
        }),

      toggleMute: () =>
        set((s) => ({ settings: { ...s.settings, muted: !s.settings.muted } })),

      toggleTheme: () =>
        set((s) => ({
          settings: {
            ...s.settings,
            theme: s.settings.theme === 'dark' ? 'light' : 'dark',
          },
        })),

      resetAll: () =>
        set({
          progress: initialProgress(),
          sessions: [],
          streak: { count: 0, lastDay: null },
          daily: { day: dayKey(), rounds: 0 },
          bestCombo: 0,
        }),
    }),
    {
      name: 'brain-trainer-v1',
      // v2: levels were rescaled from 100 to MAX_LEVEL (50); keep saved progress valid.
      version: 2,
      migrate: (persisted: unknown) => {
        const s = persisted as ProgressState
        if (s?.progress) {
          for (const id of OPERATION_IDS) {
            const p = s.progress[id]
            if (p) {
              s.progress[id] = {
                level: Math.min(Math.max(1, p.level), MAX_LEVEL),
                passes: p.passes ?? 0,
              }
            }
          }
        }
        return s
      },
    },
  ),
)

/** Streak that is still alive (today or yesterday), else 0. */
export function liveStreak(streak: { count: number; lastDay: string | null }): number {
  if (!streak.lastDay) return 0
  return streak.lastDay === dayKey() || streak.lastDay === yesterdayKey() ? streak.count : 0
}

/** Rounds completed today (0 if the stored day is stale). */
export function roundsToday(daily: { day: string; rounds: number }): number {
  return daily.day === dayKey() ? daily.rounds : 0
}
