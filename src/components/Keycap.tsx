interface KeycapProps {
  label: string
  /** Tint when the parent button is highlighted; "accent" sits on a colored button */
  tone?: 'neutral' | 'good' | 'bad' | 'accent'
  size?: 'md' | 'sm'
  className?: string
}

/** Subtle Typeform-style keyboard badge. Hidden on small touch screens. */
export function Keycap({ label, tone = 'neutral', size = 'md', className = '' }: KeycapProps) {
  const toneClass =
    tone === 'good'
      ? 'border-emerald-400/60 bg-[var(--card-2)] text-emerald-600 dark:text-emerald-300'
      : tone === 'bad'
        ? 'border-rose-400/60 bg-[var(--card-2)] text-rose-600 dark:text-rose-300'
        : tone === 'accent'
          ? 'border-black/25 bg-black/10 text-[#0b0b0f]/70'
          : 'border-[var(--border)] bg-[var(--card-2)] text-[var(--muted)]'
  const sizeClass =
    size === 'sm'
      ? 'h-5 min-w-5 px-1 text-[10px]'
      : 'h-7 min-w-7 px-1.5 text-xs'
  return (
    <span
      aria-hidden
      className={`num hidden shrink-0 items-center justify-center rounded-md border font-semibold uppercase sm:inline-flex ${sizeClass} ${toneClass} ${className}`}
    >
      {label}
    </span>
  )
}
