import { useEffect, useRef } from 'react'

/**
 * Keys are lowercase key names: "a", "enter", "escape", "space".
 * Prefix with "shift+" for shifted letters, e.g. "shift+a".
 */
export type HotkeyMap = Record<string, () => void>

export function useHotkeys(map: HotkeyMap, enabled = true) {
  const ref = useRef(map)
  useEffect(() => {
    ref.current = map
  })

  useEffect(() => {
    if (!enabled) return
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      let name = e.key === ' ' ? 'space' : e.key.toLowerCase()
      if (e.shiftKey && name.length === 1) name = `shift+${name}`
      const fn = ref.current[name]
      if (fn) {
        e.preventDefault()
        fn()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enabled])
}
