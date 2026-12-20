import { PASSES_TO_LEVEL_UP } from '../games/mental-math/config'

interface MasteryDotsProps {
  passes: number
  color?: string
}

/** 2-dot mastery indicator: filled dots = consecutive passing rounds. */
export function MasteryDots({ passes, color = '#7c8cff' }: MasteryDotsProps) {
  return (
    <div className="flex items-center gap-1.5" aria-label={`${passes} of ${PASSES_TO_LEVEL_UP} passes to level up`}>
      {Array.from({ length: PASSES_TO_LEVEL_UP }, (_, i) => {
        const filled = i < passes
        return (
          <span
            key={i}
            className="h-2.5 w-2.5 rounded-full border transition-all"
            style={{
              borderColor: filled ? color : 'var(--border)',
              background: filled ? color : 'transparent',
              boxShadow: filled ? `0 0 8px ${color}88` : undefined,
            }}
          />
        )
      })}
    </div>
  )
}
