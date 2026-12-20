import { useCallback, useEffect, useState } from 'react'
import { soundEngine } from './core/audio/soundEngine'
import { OPERATION_IDS, useProgressStore } from './core/store/useProgressStore'
import type { ModeId, OperationId, OperationProgress, SessionResult } from './core/types'
import { Dashboard } from './components/Dashboard'
import { ProgressView } from './components/ProgressView'
import { RoundSummary } from './components/RoundSummary'
import { GAME_ID } from './games/mental-math/config'
import { PlayArena } from './games/mental-math/PlayArena'
import type { AnswerRecord, RoundOutcome } from './games/mental-math/PlayArena'
import { evaluateRound } from './games/mental-math/progression'
import type { RoundEvaluation } from './games/mental-math/progression'

type View =
  | { name: 'dashboard' }
  | { name: 'progress' }
  | {
      name: 'play'
      mode: ModeId
      level: number
      mixLevels: Record<OperationId, number>
      round: number
    }
  | {
      name: 'summary'
      session: SessionResult
      evaluation: RoundEvaluation
      before: OperationProgress
      answers: AnswerRecord[]
    }

function frontierLevels(): Record<OperationId, number> {
  const { progress } = useProgressStore.getState()
  return Object.fromEntries(OPERATION_IDS.map((id) => [id, progress[id].level])) as Record<
    OperationId,
    number
  >
}

export default function App() {
  const theme = useProgressStore((s) => s.settings.theme)
  const muted = useProgressStore((s) => s.settings.muted)
  const [view, setView] = useState<View>({ name: 'dashboard' })

  // Theme: class on <html> + browser chrome color.
  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', theme === 'dark')
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#0b0b0f' : '#f6f6f9')
  }, [theme])

  useEffect(() => {
    soundEngine.setMuted(muted)
  }, [muted])

  const startRound = useCallback((mode: ModeId, level: number) => {
    soundEngine.unlock()
    soundEngine.click()
    const mixLevels = frontierLevels()
    const playLevel =
      mode === 'mix'
        ? Math.round(OPERATION_IDS.reduce((n, id) => n + mixLevels[id], 0) / OPERATION_IDS.length)
        : level
    setView((v) => ({
      name: 'play',
      mode,
      level: playLevel,
      mixLevels,
      round: v.name === 'play' ? v.round + 1 : 1,
    }))
  }, [])

  const goHome = useCallback(() => setView({ name: 'dashboard' }), [])
  const goProgress = useCallback(() => setView({ name: 'progress' }), [])

  const finishRound = useCallback(
    (outcome: RoundOutcome) => {
      if (view.name !== 'play') return
      const { mode, level } = view
      const { answers, bestCombo, targetTime } = outcome
      const store = useProgressStore.getState()
      const isMix = mode === 'mix'
      const before: OperationProgress = isMix
        ? { level, passes: 0 }
        : store.progress[mode as OperationId]

      const total = answers.length
      const correct = answers.filter((a) => a.correct).length
      const avgTime = total > 0 ? answers.reduce((s, a) => s + a.time, 0) / total : 0

      const evaluation = evaluateRound({
        level,
        progress: before,
        correct,
        total,
        avgTime,
        targetTime,
        practice: isMix,
      })
      const session: SessionResult = {
        id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        date: new Date().toISOString(),
        gameId: GAME_ID,
        operation: mode,
        level,
        total,
        correct,
        accuracy: evaluation.accuracy * 100,
        avgTime,
        targetTime: evaluation.targetTime,
        passed: evaluation.passed,
        leveledUp: evaluation.leveledUp,
        skipped: evaluation.skipped,
        bestCombo,
      }
      store.commitSession(session, isMix ? undefined : evaluation.next)
      setView({ name: 'summary', session, evaluation, before, answers })
    },
    [view],
  )

  if (view.name === 'play') {
    return (
      <PlayArena
        key={`${view.mode}-${view.level}-${view.round}`}
        mode={view.mode}
        level={view.level}
        mixLevels={view.mixLevels}
        onFinish={finishRound}
        onExit={goHome}
      />
    )
  }

  if (view.name === 'summary') {
    const { session, evaluation } = view
    // Counted rounds continue at the (possibly new) frontier; practice rounds repeat.
    const nextLevel = evaluation.counted ? evaluation.next.level : session.level
    return (
      <RoundSummary
        key={session.id}
        session={session}
        evaluation={evaluation}
        before={view.before}
        answers={view.answers}
        nextLevel={nextLevel}
        onNext={() => startRound(session.operation, nextLevel)}
        onHome={goHome}
        onProgress={goProgress}
      />
    )
  }

  if (view.name === 'progress') {
    return <ProgressView onBack={goHome} />
  }

  return <Dashboard onPlay={startRound} onOpenProgress={goProgress} />
}
