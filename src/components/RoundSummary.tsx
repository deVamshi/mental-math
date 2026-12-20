import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import confetti from 'canvas-confetti'
import { ArrowRight, Check, House, TrendingUp, X } from 'lucide-react'
import { soundEngine } from '../core/audio/soundEngine'
import { useHotkeys } from '../core/useHotkeys'
import { Keycap } from './Keycap'
import type { OperationProgress, SessionResult } from '../core/types'
import { MODE_BY_ID, PASSES_TO_LEVEL_UP, tierName } from '../games/mental-math/config'
import type { AnswerRecord } from '../games/mental-math/PlayArena'
import { minCorrectToPass } from '../games/mental-math/progression'
import type { RoundEvaluation } from '../games/mental-math/progression'
import { MasteryDots } from './MasteryDots'

interface RoundSummaryProps {
  session: SessionResult
  evaluation: RoundEvaluation
  before: OperationProgress
  answers: AnswerRecord[]
  nextLevel: number
  onNext: () => void
  onHome: () => void
  onProgress: () => void
}

function fireConfetti() {
  const base = { disableForReducedMotion: true, zIndex: 100 }
  confetti({ ...base, particleCount: 120, spread: 80, startVelocity: 45, origin: { y: 0.65 } })
  window.setTimeout(() => {
    confetti({ ...base, particleCount: 70, angle: 60, spread: 60, origin: { x: 0, y: 0.7 } })
    confetti({ ...base, particleCount: 70, angle: 120, spread: 60, origin: { x: 1, y: 0.7 } })
  }, 220)
}

export function RoundSummary({
  session,
  evaluation,
  before,
  answers,
  nextLevel,
  onNext,
  onHome,
  onProgress,
}: RoundSummaryProps) {
  const meta = MODE_BY_ID[session.operation]
  const isMix = session.operation === 'mix'
  const { next, leveledUp, skipped, counted, passed } = evaluation
  const mistakes = answers.filter((a) => !a.correct)

  // Level badge: show the old level first, then flip to the new one on level-up.
  const [shownLevel, setShownLevel] = useState(session.level)
  useEffect(() => {
    if (!leveledUp) return
    const t = window.setTimeout(() => setShownLevel(next.level), 900)
    return () => window.clearTimeout(t)
  }, [leveledUp, next.level])

  const firedRef = useRef(false)
  useEffect(() => {
    if (!leveledUp || firedRef.current) return
    firedRef.current = true
    soundEngine.levelUp()
    const t = window.setTimeout(fireConfetti, 700)
    return () => window.clearTimeout(t)
  }, [leveledUp])

  useHotkeys({ enter: onNext, space: onNext, h: onHome, escape: onHome, g: onProgress })

  const needed = minCorrectToPass(session.total)

  let headline: string
  let sub: string
  if (!counted) {
    headline = passed ? 'Nice practice round' : 'Keep practicing'
    sub = isMix
      ? 'Random rounds are practice. Your operation levels stay as they are.'
      : `Replaying Level ${session.level}. Your frontier stays at Level ${before.level}.`
  } else if (skipped) {
    headline = 'Flawless. Skipping ahead!'
    sub = `Perfect score at lightning speed. You jumped to Level ${next.level}.`
  } else if (leveledUp) {
    headline = `Level ${next.level} unlocked`
    sub = `Two clean passes in a row at Level ${session.level}.`
  } else if (passed) {
    headline = 'Round passed'
    sub = `${next.passes}/${PASSES_TO_LEVEL_UP} passes to Level ${Math.min(100, session.level + 1)}. One more clean round.`
  } else {
    const slow = session.correct >= needed
    headline = slow ? 'Accurate, but a bit slow' : 'Not quite there'
    sub = slow
      ? `Get your average under ${session.targetTime.toFixed(1)}s per question to pass.`
      : `You need ${needed}/${session.total} correct and under ${session.targetTime.toFixed(1)}s per question.`
  }

  const accent = leveledUp ? '#34d399' : passed ? meta.hue : 'var(--muted)'

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-4 pb-10 pt-[max(1.5rem,env(safe-area-inset-top))]">
      <div className="flex flex-1 flex-col items-center">
        <div className="mt-4 flex flex-col items-center text-center">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            className="relative flex h-28 w-28 items-center justify-center rounded-3xl border"
            style={{ borderColor: accent, background: `${meta.hue}14` }}
          >
            <div className="text-center leading-none">
              <div className="mb-1 text-[10px] uppercase tracking-widest text-[var(--muted)]">
                {meta.name}
              </div>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div
                  key={shownLevel}
                  initial={{ y: 24, opacity: 0, scale: 0.7 }}
                  animate={{ y: 0, opacity: 1, scale: 1 }}
                  exit={{ y: -24, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                  className="num text-5xl font-bold"
                  style={{ color: leveledUp && shownLevel === next.level ? '#34d399' : undefined }}
                >
                  {shownLevel}
                </motion.div>
              </AnimatePresence>
            </div>
            {leveledUp && shownLevel === next.level && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 400, damping: 14 }}
                className="absolute -right-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full bg-emerald-400 text-[#0b0b0f]"
              >
                <TrendingUp size={16} strokeWidth={3} />
              </motion.span>
            )}
          </motion.div>

          <h1 className="mt-5 text-2xl font-semibold tracking-tight">{headline}</h1>
          <p className="mt-1 max-w-sm text-sm text-[var(--muted)]">{sub}</p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {tierName(leveledUp ? next.level : session.level)} tier
          </p>
        </div>

        {counted && (
          <div className="mt-5 flex items-center gap-3 rounded-full border border-[var(--border)] bg-[var(--card)] px-4 py-2">
            <MasteryDots passes={leveledUp ? PASSES_TO_LEVEL_UP : next.passes} color={meta.hue} />
            <span className="num text-xs text-[var(--muted)]">
              {leveledUp
                ? 'Level up!'
                : `${next.passes}/${PASSES_TO_LEVEL_UP} passes to Level Up`}
            </span>
          </div>
        )}

        <div className="mt-6 grid w-full grid-cols-3 gap-2 sm:gap-3">
          <Stat
            label="Accuracy"
            value={`${Math.round(session.accuracy)}%`}
            hint={`${session.correct}/${session.total}`}
            ok={session.correct >= needed}
          />
          <Stat
            label="Avg time"
            value={`${session.avgTime.toFixed(1)}s`}
            hint={`goal ≤ ${session.targetTime.toFixed(1)}s`}
            ok={session.avgTime <= session.targetTime}
          />
          <Stat label="Best combo" value={`${session.bestCombo}x`} hint="in a row" />
        </div>

        {mistakes.length > 0 ? (
          <section className="mt-6 w-full">
            <h2 className="mb-2 text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
              Review mistakes ({mistakes.length})
            </h2>
            <ul className="max-h-60 space-y-2 overflow-y-auto pr-1">
              {mistakes.map((m) => (
                <li
                  key={m.question.id}
                  className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 py-2.5"
                >
                  <span className="num min-w-0 break-words text-sm font-medium">{m.question.prompt}</span>
                  <span className="num flex shrink-0 items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 text-rose-500 dark:text-rose-300">
                      <X size={12} />
                      {m.picked}
                      {m.question.unit ?? ''}
                    </span>
                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-300">
                      <Check size={12} />
                      {m.question.answer}
                      {m.question.unit ?? ''}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <p className="mt-6 text-sm text-emerald-600 dark:text-emerald-300">
            No mistakes this round.
          </p>
        )}
      </div>

      <div className="mt-8 grid gap-2">
        <button
          type="button"
          onClick={onNext}
          className="inline-flex h-14 touch-manipulation select-none items-center justify-center gap-2 rounded-2xl text-base font-semibold text-[#0b0b0f] transition-transform active:scale-[0.98]"
          style={{ background: meta.hue }}
        >
          {nextLevel === session.level ? 'Play again' : `Play Level ${nextLevel}`}
          <ArrowRight size={18} />
          <Keycap label="Enter" tone="accent" size="sm" />
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onHome}
            className="inline-flex h-12 touch-manipulation select-none items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)] text-sm font-medium text-[var(--muted)] transition-colors hover:text-[var(--fg)] active:scale-95"
          >
            <House size={16} /> Home
            <Keycap label="H" size="sm" />
          </button>
          <button
            type="button"
            onClick={onProgress}
            className="inline-flex h-12 touch-manipulation select-none items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)] text-sm font-medium text-[var(--muted)] transition-colors hover:text-[var(--fg)] active:scale-95"
          >
            <TrendingUp size={16} /> Progress
            <Keycap label="G" size="sm" />
          </button>
        </div>
      </div>
    </div>
  )
}

function Stat({
  label,
  value,
  hint,
  ok,
}: {
  label: string
  value: string
  hint: string
  ok?: boolean
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-2 text-center sm:p-3">
      <div className="text-[10px] uppercase tracking-wider text-[var(--muted)]">{label}</div>
      <div
        className={`num mt-1 text-2xl font-semibold ${
          ok === undefined ? '' : ok ? 'text-emerald-600 dark:text-emerald-300' : 'text-rose-500 dark:text-rose-300'
        }`}
      >
        {value}
      </div>
      <div className="num mt-0.5 truncate text-[11px] text-[var(--muted)]">{hint}</div>
    </div>
  )
}
