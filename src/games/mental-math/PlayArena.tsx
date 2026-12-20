import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Pause, Play, X } from 'lucide-react'
import { soundEngine, vibrate } from '../../core/audio/soundEngine'
import { useHotkeys } from '../../core/useHotkeys'
import type { HotkeyMap } from '../../core/useHotkeys'
import type { ModeId, OperationId } from '../../core/types'
import { Keycap } from '../../components/Keycap'
import { iconButtonClass, KeyHint, SoundToggle } from '../../components/HeaderToggles'
import { MODE_BY_ID, targetTimeFor } from './config'
import { generateMixRound, generateRound } from './generator'
import type { Question } from './generator'

export interface AnswerRecord {
  question: Question
  /** The option value the player chose */
  picked: number
  correct: boolean
  /** Seconds spent on the question (capped) */
  time: number
}

export interface RoundOutcome {
  answers: AnswerRecord[]
  bestCombo: number
  /** Mean target seconds/question across the round's questions */
  targetTime: number
}

interface PlayArenaProps {
  mode: ModeId
  /** Level for a single operation (average level for Random) */
  level: number
  /** Frontier level per operation, used by Random */
  mixLevels: Record<OperationId, number>
  onFinish: (outcome: RoundOutcome) => void
  onExit: () => void
}

const LETTERS = ['A', 'B', 'C', 'D'] as const
const MAX_QUESTION_TIME = 20
const CORRECT_DELAY_MS = 300
const WRONG_DELAY_MS = 700

type OptionState = 'idle' | 'correct' | 'wrong' | 'reveal' | 'dim'

function optionClasses(state: OptionState): string {
  switch (state) {
    case 'correct':
      return 'border-emerald-400 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
    case 'reveal':
      return 'border-emerald-400 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
    case 'wrong':
      return 'border-rose-400 bg-rose-500/15 text-rose-600 dark:text-rose-300'
    case 'dim':
      return 'border-[var(--border)] bg-[var(--card)] opacity-40'
    default:
      return 'border-[var(--border)] bg-[var(--card)] hover:border-[var(--muted)] hover:bg-[var(--card-2)]'
  }
}

function PromptText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\?)/).map((part, i) =>
        part === '?' ? (
          <span key={i} className="text-[#7c8cff]">
            ?
          </span>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  )
}

/** Font size that always fits the available width (monospace ≈ 0.62em per char). */
function promptFontSize(len: number): string {
  const perChar = (len * 0.62).toFixed(2)
  return `min(4.5rem, calc((min(100vw, 42rem) - 2rem) / ${perChar}))`
}

function QuestionTimer({
  startedAt,
  running,
  target,
}: {
  startedAt: number
  running: boolean
  target: number
}) {
  const [now, setNow] = useState(() => performance.now())
  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => setNow(performance.now()), 100)
    return () => window.clearInterval(id)
  }, [running])
  const sec = Math.min(MAX_QUESTION_TIME, Math.max(0, (now - startedAt) / 1000))
  const over = sec > target
  return (
    <span
      className={`num w-11 text-right text-sm font-medium transition-colors ${
        over ? 'text-amber-400' : 'text-[var(--muted)]'
      }`}
      aria-label="Time on this question"
    >
      {sec.toFixed(1)}s
    </span>
  )
}

export function PlayArena({ mode, level, mixLevels, onFinish, onExit }: PlayArenaProps) {
  const meta = MODE_BY_ID[mode]

  const [questions] = useState(() =>
    mode === 'mix' ? generateMixRound(mixLevels) : generateRound(mode, level),
  )
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [combo, setCombo] = useState(0)
  const [paused, setPaused] = useState(false)
  const [startedAt, setStartedAt] = useState(() => performance.now())

  const answersRef = useRef<AnswerRecord[]>([])
  const bestComboRef = useRef(0)
  const pauseStartRef = useRef(0)
  const finishedRef = useRef(false)

  const q = questions[index]
  const total = questions.length
  const inFeedback = picked !== null
  const qTarget = targetTimeFor(q.operation, q.level)
  const roundTarget =
    questions.reduce((n, x) => n + targetTimeFor(x.operation, x.level), 0) / questions.length

  const select = useCallback(
    (i: number) => {
      if (paused || picked !== null) return
      const elapsed = Math.min(MAX_QUESTION_TIME, (performance.now() - startedAt) / 1000)
      const correct = i === q.correctIndex
      answersRef.current.push({
        question: q,
        picked: q.options[i],
        correct,
        time: elapsed,
      })
      const nextCombo = correct ? combo + 1 : 0
      bestComboRef.current = Math.max(bestComboRef.current, nextCombo)
      setCombo(nextCombo)
      setPicked(i)
      if (correct) soundEngine.correct(nextCombo - 1)
      else soundEngine.wrong()
      vibrate(15)
    },
    [paused, picked, startedAt, q, combo],
  )

  // Auto-advance after feedback (also restarts cleanly after a pause).
  useEffect(() => {
    if (picked === null || paused) return
    const delay = picked === q.correctIndex ? CORRECT_DELAY_MS : WRONG_DELAY_MS
    const t = window.setTimeout(() => {
      if (index + 1 >= questions.length) {
        if (!finishedRef.current) {
          finishedRef.current = true
          onFinish({
            answers: answersRef.current,
            bestCombo: bestComboRef.current,
            targetTime: roundTarget,
          })
        }
      } else {
        setIndex((i) => i + 1)
        setPicked(null)
        setStartedAt(performance.now())
      }
    }, delay)
    return () => window.clearTimeout(t)
  }, [picked, paused, index, questions.length, q.correctIndex, onFinish, roundTarget])

  const pause = useCallback(() => {
    pauseStartRef.current = performance.now()
    setPaused(true)
  }, [])

  const resume = useCallback(() => {
    const pausedFor = performance.now() - pauseStartRef.current
    setStartedAt((s) => s + pausedFor)
    setPaused(false)
  }, [])

  // Keyboard: A-D answer, P/Esc pause. While paused: R/Enter/Space resume, Q/Esc quit.
  const keys: HotkeyMap = paused
    ? { enter: resume, space: resume, r: resume, q: onExit, escape: onExit }
    : {
        a: () => select(0),
        b: () => select(1),
        c: () => select(2),
        d: () => select(3),
        p: pause,
        escape: pause,
      }
  useHotkeys(keys)

  const stateFor = (i: number): OptionState => {
    if (picked === null) return 'idle'
    if (i === q.correctIndex) return picked === i ? 'correct' : 'reveal'
    if (i === picked) return 'wrong'
    return 'dim'
  }

  const progressPct = ((index + (inFeedback ? 1 : 0)) / total) * 100

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-hidden">
      {/* Thin top progress bar */}
      <div className="fixed inset-x-0 top-0 z-20 h-1 bg-[var(--card-2)]">
        <motion.div
          className="h-full rounded-r-full"
          style={{ background: meta.hue }}
          animate={{ width: `${progressPct}%` }}
          transition={{ type: 'spring', stiffness: 160, damping: 24 }}
        />
      </div>

      <header className="mx-auto flex w-full max-w-2xl items-center justify-between gap-2 px-4 pt-[max(1.25rem,env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={pause}
          aria-label="Pause (P)"
          title="Pause (P or Esc)"
          className={iconButtonClass}
        >
          <Pause size={17} />
          <KeyHint label="P" />
        </button>
        <div className="min-w-0 text-center leading-tight">
          <div className="truncate text-sm font-medium">{meta.name}</div>
          <div className="num text-xs text-[var(--muted)]">
            {mode === 'mix' ? 'Mixed levels' : `Level ${level}`}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <QuestionTimer startedAt={startedAt} running={!paused && !inFeedback} target={qTarget} />
          <SoundToggle />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 pb-10">
        <div className="num mb-2 flex items-center gap-2 text-sm text-[var(--muted)]">
          <span>
            {index + 1} <span className="opacity-50">/ {total}</span>
          </span>
          {mode === 'mix' && (
            <span
              className="flex h-5 w-5 items-center justify-center rounded-md text-xs font-bold"
              style={{
                background: `${MODE_BY_ID[q.operation].hue}22`,
                color: MODE_BY_ID[q.operation].hue,
              }}
            >
              {MODE_BY_ID[q.operation].symbol}
            </span>
          )}
        </div>

        <div className="mb-6 flex h-9 items-center">
          <AnimatePresence>
            {combo >= 3 && (
              <motion.div
                key={combo}
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ type: 'spring', stiffness: 500, damping: 18 }}
                className="glow-streak num rounded-full border border-orange-400/40 bg-orange-400/10 px-3 py-1 text-sm font-semibold text-orange-500 dark:text-orange-300"
              >
                🔥 {combo}x
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={q.id}
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -28 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="flex w-full min-w-0 flex-col items-center"
          >
            <h2
              className="num mb-10 max-w-full whitespace-nowrap text-center font-semibold tracking-tight sm:mb-14"
              style={{ fontSize: promptFontSize(q.prompt.length) }}
              aria-live="polite"
            >
              <PromptText text={q.prompt} />
            </h2>

            <div className="grid w-full grid-cols-2 gap-3 sm:gap-4">
              {q.options.map((opt, i) => {
                const s = stateFor(i)
                return (
                  <motion.button
                    key={`${q.id}-${i}`}
                    type="button"
                    tabIndex={-1}
                    onClick={() => select(i)}
                    disabled={inFeedback}
                    whileTap={inFeedback ? undefined : { scale: 0.96 }}
                    animate={
                      s === 'correct'
                        ? { scale: 1.05, x: 0 }
                        : s === 'wrong'
                          ? { scale: 1, x: [0, -10, 10, -8, 8, -4, 0] }
                          : { scale: 1, x: 0 }
                    }
                    transition={
                      s === 'wrong'
                        ? { duration: 0.4, ease: 'easeInOut' }
                        : { type: 'spring', stiffness: 600, damping: 16 }
                    }
                    className={`relative flex min-h-[88px] min-w-0 touch-manipulation select-none items-center justify-center rounded-2xl border px-3 text-3xl font-semibold transition-colors sm:min-h-[108px] sm:px-4 sm:text-4xl ${optionClasses(s)}`}
                  >
                    <span className="absolute left-4 top-1/2 -translate-y-1/2">
                      <Keycap
                        label={LETTERS[i]}
                        tone={s === 'correct' || s === 'reveal' ? 'good' : s === 'wrong' ? 'bad' : 'neutral'}
                      />
                    </span>
                    <span className="num">
                      {opt}
                      {q.unit ?? ''}
                    </span>
                  </motion.button>
                )
              })}
            </div>
          </motion.div>
        </AnimatePresence>
      </main>

      <AnimatePresence>
        {paused && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-30 flex items-center justify-center bg-[var(--bg)]/85 px-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.94, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              className="w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 text-center"
            >
              <h3 className="text-xl font-semibold">Paused</h3>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Your timer is stopped. This round won’t count if you quit.
              </p>
              <div className="mt-6 grid gap-2">
                <button
                  type="button"
                  onClick={resume}
                  className="inline-flex h-12 touch-manipulation select-none items-center justify-center gap-2 rounded-xl text-sm font-semibold text-[#0b0b0f] active:scale-95"
                  style={{ background: meta.hue }}
                >
                  <Play size={15} fill="currentColor" /> Resume
                  <Keycap label="R" tone="accent" size="sm" />
                </button>
                <button
                  type="button"
                  onClick={onExit}
                  className="inline-flex h-12 touch-manipulation select-none items-center justify-center gap-2 rounded-xl border border-[var(--border)] text-sm font-medium text-[var(--muted)] transition-colors hover:text-[var(--fg)] active:scale-95"
                >
                  <X size={15} /> Quit round
                  <Keycap label="Q" size="sm" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
