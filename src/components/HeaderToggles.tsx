import { Moon, Sun, Volume2, VolumeX } from 'lucide-react'
import { soundEngine } from '../core/audio/soundEngine'
import { useProgressStore } from '../core/store/useProgressStore'
import { useHotkeys } from '../core/useHotkeys'
import { Keycap } from './Keycap'

export const iconButtonClass =
  'relative inline-flex h-10 w-10 shrink-0 touch-manipulation select-none items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--card)] text-[var(--muted)] transition-colors hover:text-[var(--fg)] active:scale-95'

/** Tiny key hint pinned to the corner of an icon button. */
export function KeyHint({ label }: { label: string }) {
  return <Keycap label={label} size="sm" className="absolute -bottom-1.5 -right-1.5" />
}

export function SoundToggle() {
  const muted = useProgressStore((s) => s.settings.muted)
  const toggleMute = useProgressStore((s) => s.toggleMute)

  const toggle = () => {
    // Unmuting: enable the engine first so the confirmation click is audible.
    if (muted) {
      soundEngine.setMuted(false)
      soundEngine.click()
    }
    toggleMute()
  }
  useHotkeys({ x: toggle })

  return (
    <button
      type="button"
      className={iconButtonClass}
      aria-label={muted ? 'Unmute sound (X)' : 'Mute sound (X)'}
      title={muted ? 'Unmute (X)' : 'Mute (X)'}
      onClick={toggle}
    >
      {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
      <KeyHint label="X" />
    </button>
  )
}

export function ThemeToggle() {
  const theme = useProgressStore((s) => s.settings.theme)
  const toggleTheme = useProgressStore((s) => s.toggleTheme)
  useHotkeys({ t: toggleTheme })

  return (
    <button
      type="button"
      className={iconButtonClass}
      aria-label={theme === 'dark' ? 'Switch to light mode (T)' : 'Switch to dark mode (T)'}
      title={theme === 'dark' ? 'Light mode (T)' : 'Dark mode (T)'}
      onClick={toggleTheme}
    >
      {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
      <KeyHint label="T" />
    </button>
  )
}
