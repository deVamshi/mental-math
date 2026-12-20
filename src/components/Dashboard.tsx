import { useState } from 'react'
import { motion } from 'motion/react'
import {
  Brain,
  ChartColumn,
  ChevronLeft,
  ChevronRight,
  Flame,
  Gauge,
  Grid3x3,
  Lock,
  Play,
} from 'lucide-react'
import {
  DAILY_GOAL,
  liveStreak,
  roundsToday,
  useProgressStore,
} from '../core/store/useProgressStore'
import { useHotkeys } from '../core/useHotkeys'
import type { HotkeyMap } from '../core/useHotkeys'
import type { ModeId, OperationId } from '../core/types'
import {
  MAX_LEVEL,
  MIX_META,
  OPERATIONS,
  PASSES_TO_LEVEL_UP,
  tierName,
} from '../games/mental-math/config'
import { iconButtonClass, KeyHint, SoundToggle, ThemeToggle } from './HeaderToggles'
import { Keycap } from './Keycap'
import { MasteryDots } from './MasteryDots'

interface DashboardProps {
  onPlay: (mode: ModeId, level: number) => void
  onOpenProgress: () => void
}

function greeting(): string {
  const h = new Date().getHours()
  if (h < 5) return 'Late night focus'
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

function GoalRing({ done, goal }: { done: number; goal: number }) {
  const r = 15
  const c = 2 * Math.PI * r
  const pct = Math.min(1, done / goal)
  const complete = done >= goal
  return (
    <div
      className="relative flex h-10 w-10 shrink-0 items-center justify-center"
      title={`Daily goal: ${Math.min(done, goal)}/${goal} rounds`}
      aria-label={`Daily goal ${Math.min(done, goal)} of ${goal} rounds`}
    >
      <svg viewBox="0 0 40 40" className="-rotate-90" width="40" height="40">
        <circle cx="20" cy="20" r={r} fill="none" stroke="var(--border)" strokeWidth="3.5" />
        <motion.circle
          cx="20"
          cy="20"
          r={r}
          fill="none"
          stroke={complete ? '#34d399' : '#7c8cff'}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - pct) }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
        />
      </svg>
      <span className="num absolute text-[11px] font-semibold">
        {Math.min(done, goal)}/{goal}
      </span>
    </div>
  )
}

const SOON = [
  { name: 'Estimation', icon: Gauge },
  { name: 'Dual N-Back', icon: Brain },
  { name: 'Sudoku', icon: Grid3x3 },
]

const stepBtn =
  'relative flex h-8 w-7 touch-manipulation select-none items-center justify-center rounded-lg text-[var(--muted)] transition-colors hover:bg-[var(--card-2)] hover:text-[var(--fg)] disabled:opacity-25 sm:w-8'

export function Dashboard({ onPlay, onOpenProgress }: DashboardProps) {
  const progress = useProgressStore((s) => s.progress)
  const streakState = useProgressStore((s) => s.streak)
  const daily = useProgressStore((s) => s.daily)
  const streak = liveStreak(streakState)
  const today = roundsToday(daily)

  const [selected, setSelected] = useState<Partial<Record<OperationId, number>>>({})
  const levelOf = (id: OperationId) => Math.min(selected[id] ?? progress[id].level, progress[id].level)

  /** Shift+letter steps the level down, wrapping back up to the frontier. */
  const cycleDown = (id: OperationId) =>
    setSelected((s) => {
      const cur = Math.min(s[id] ?? progress[id].level, progress[id].level)
      return { ...s, [id]: cur <= 1 ? progress[id].level : cur - 1 }
    })

  const playMix = () => {
    const sum = OPERATIONS.reduce((n, o) => n + progress[o.id].level, 0)
    onPlay('mix', Math.round(sum / OPERATIONS.length))
  }

  const keys: HotkeyMap = { g: onOpenProgress, r: playMix }
  for (const op of OPERATIONS) {
    keys[op.key] = () => onPlay(op.id, levelOf(op.id))
    keys[`shift+${op.key}`] = () => cycleDown(op.id)
  }
  useHotkeys(keys)

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-4 pb-10 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-4">
        <div className="min-w-0">
          <p className="text-sm text-[var(--muted)]">{greeting()}</p>
          <h1 className="text-2xl font-semibold tracking-tight">Mental Math</h1>
        </div>
        <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end">
          <div
            className="flex h-10 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3"
            title="Daily streak"
          >
            <Flame
              size={17}
              className={streak > 0 ? 'text-orange-400' : 'text-[var(--muted)]'}
              fill={streak > 0 ? 'currentColor' : 'none'}
            />
            <span className="num text-sm font-semibold">{streak}</span>
          </div>
          <GoalRing done={today} goal={DAILY_GOAL} />
          <SoundToggle />
          <ThemeToggle />
          <button
            type="button"
            className={iconButtonClass}
            aria-label="Progress and history (G)"
            title="Progress (G)"
            onClick={onOpenProgress}
          >
            <ChartColumn size={18} />
            <KeyHint label="G" />
          </button>
        </div>
      </header>

      <p className="mt-6 text-sm text-[var(--muted)]">
        {today >= DAILY_GOAL
          ? 'Daily goal complete. Anything more is a bonus.'
          : `${DAILY_GOAL - today} more ${DAILY_GOAL - today === 1 ? 'round' : 'rounds'} for today’s goal.`}
      </p>

      <main className="mt-4 grid gap-3">
        {OPERATIONS.map((op, i) => {
          const p = progress[op.id]
          const level = levelOf(op.id)
          const isFrontier = level === p.level
          const Icon = op.icon
          return (
            <motion.section
              key={op.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05, type: 'spring', stiffness: 260, damping: 26 }}
              className="min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4"
            >
              <div className="flex items-center gap-3 sm:gap-4">
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:h-12 sm:w-12"
                  style={{ background: `${op.hue}1f`, color: op.hue }}
                >
                  <Icon size={22} strokeWidth={2.5} />
                </div>

                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-base font-semibold">{op.name}</h2>
                  <p className="truncate text-xs text-[var(--muted)]">
                    <span className="text-[var(--fg)]/80">{tierName(level)}</span>
                    <span className="hidden sm:inline"> · {op.blurb}</span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onPlay(op.id, level)}
                  aria-label={`Play ${op.name} (${op.key.toUpperCase()})`}
                  className="inline-flex h-11 w-11 shrink-0 touch-manipulation select-none items-center justify-center gap-2 rounded-xl text-sm font-semibold text-[#0b0b0f] transition-transform active:scale-95 sm:w-auto sm:px-4"
                  style={{ background: op.hue }}
                >
                  <Play size={15} fill="currentColor" />
                  <span className="hidden sm:inline">Play</span>
                  <Keycap label={op.key} tone="accent" size="sm" />
                </button>
              </div>

              <div className="mt-3 flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <div className="h-1.5 overflow-hidden rounded-full bg-[var(--card-2)]">
                    <motion.div
                      className="h-full rounded-full"
                      style={{ background: op.hue }}
                      initial={{ width: 0 }}
                      animate={{
                        width: isFrontier
                          ? `${(p.passes / PASSES_TO_LEVEL_UP) * 100}%`
                          : '100%',
                      }}
                      transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                    />
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-xs text-[var(--muted)]">
                    {isFrontier ? (
                      p.level >= MAX_LEVEL ? (
                        <span>Max level reached</span>
                      ) : (
                        <>
                          <MasteryDots passes={p.passes} color={op.hue} />
                          <span className="num truncate">
                            {p.passes}/{PASSES_TO_LEVEL_UP} to Level {p.level + 1}
                          </span>
                        </>
                      )
                    ) : (
                      <span className="truncate">Practice · frontier is Level {p.level}</span>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center">
                  <button
                    type="button"
                    aria-label={`Lower ${op.name} level (Shift+${op.key.toUpperCase()})`}
                    title={`Lower level (Shift+${op.key.toUpperCase()})`}
                    disabled={level <= 1}
                    onClick={() => setSelected((s) => ({ ...s, [op.id]: level - 1 }))}
                    className={stepBtn}
                  >
                    <ChevronLeft size={16} />
                    <Keycap
                      label={`⇧${op.key}`}
                      size="sm"
                      className="absolute -bottom-2.5 left-0"
                    />
                  </button>
                  <div className="w-11 text-center leading-tight sm:w-14">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--muted)]">Lvl</div>
                    <div className="num text-xl font-semibold">{level}</div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Raise ${op.name} level`}
                    disabled={level >= p.level}
                    onClick={() => setSelected((s) => ({ ...s, [op.id]: level + 1 }))}
                    className={stepBtn}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </motion.section>
          )
        })}

        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: OPERATIONS.length * 0.05, type: 'spring', stiffness: 260, damping: 26 }}
          className="min-w-0 rounded-2xl border border-dashed border-[#7c8cff]/50 bg-[var(--card)] p-4"
        >
          <div className="flex items-center gap-3 sm:gap-4">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:h-12 sm:w-12"
              style={{ background: `${MIX_META.hue}1f`, color: MIX_META.hue }}
            >
              <MIX_META.icon size={22} strokeWidth={2.5} />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-base font-semibold">{MIX_META.name}</h2>
              <p className="truncate text-xs text-[var(--muted)]">
                All five mixed at your levels
                <span className="hidden sm:inline"> · practice, doesn’t change levels</span>
              </p>
            </div>
            <button
              type="button"
              onClick={playMix}
              aria-label={`Play Random (${MIX_META.key.toUpperCase()})`}
              className="inline-flex h-11 w-11 shrink-0 touch-manipulation select-none items-center justify-center gap-2 rounded-xl text-sm font-semibold text-[#0b0b0f] transition-transform active:scale-95 sm:w-auto sm:px-4"
              style={{ background: MIX_META.hue }}
            >
              <Play size={15} fill="currentColor" />
              <span className="hidden sm:inline">Play</span>
              <Keycap label={MIX_META.key} tone="accent" size="sm" />
            </button>
          </div>
          <p className="num mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--muted)]">
            {OPERATIONS.map((o) => (
              <span key={o.id}>
                <span style={{ color: o.hue }}>{o.symbol}</span> {progress[o.id].level}
              </span>
            ))}
          </p>
        </motion.section>
      </main>

      <section className="mt-8">
        <p className="mb-3 text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
          Coming soon
        </p>
        <div className="grid grid-cols-3 gap-3">
          {SOON.map(({ name, icon: Icon }) => (
            <div
              key={name}
              className="relative flex min-w-0 flex-col items-center gap-2 rounded-2xl border border-dashed border-[var(--border)] px-2 py-4 text-center opacity-60"
            >
              <Icon size={18} className="text-[var(--muted)]" />
              <span className="max-w-full truncate text-xs font-medium">{name}</span>
              <Lock size={11} className="absolute right-2 top-2 text-[var(--muted)]" />
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
