/**
 * Procedural sound effects built on the Web Audio API.
 * No audio files: every sound is synthesized from oscillators.
 */

type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext }

let ctx: AudioContext | null = null
let muted = false

function getCtx(): AudioContext | null {
  if (muted) return null
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as WebkitWindow).webkitAudioContext
    if (!Ctor) return null
    try {
      ctx = new Ctor()
    } catch {
      return null
    }
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

interface ToneOpts {
  freq: number
  start?: number
  duration?: number
  type?: OscillatorType
  gain?: number
  endFreq?: number
}

function tone(c: AudioContext, o: ToneOpts) {
  const t0 = c.currentTime + (o.start ?? 0)
  const dur = o.duration ?? 0.15
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.type = o.type ?? 'sine'
  osc.frequency.setValueAtTime(o.freq, t0)
  if (o.endFreq) osc.frequency.exponentialRampToValueAtTime(o.endFreq, t0 + dur)
  const peak = o.gain ?? 0.12
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(peak, t0 + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(g).connect(c.destination)
  osc.start(t0)
  osc.stop(t0 + dur + 0.02)
}

// Major pentatonic steps so rising combos always sound pleasant.
const PENTATONIC = [0, 2, 4, 7, 9]

function comboFreq(combo: number): number {
  const base = 523.25 // C5
  const step = Math.min(combo, 14)
  const octave = Math.floor(step / PENTATONIC.length)
  const semis = PENTATONIC[step % PENTATONIC.length] + octave * 12
  return base * Math.pow(2, semis / 12)
}

export const soundEngine = {
  setMuted(value: boolean) {
    muted = value
  },

  /** Call from a user gesture so mobile browsers allow audio. */
  unlock() {
    getCtx()
  },

  correct(combo: number) {
    const c = getCtx()
    if (!c) return
    const f = comboFreq(combo)
    tone(c, { freq: f, duration: 0.14, type: 'triangle', gain: 0.14 })
    tone(c, { freq: f * 1.5, start: 0.06, duration: 0.16, type: 'sine', gain: 0.08 })
  },

  wrong() {
    const c = getCtx()
    if (!c) return
    tone(c, { freq: 180, endFreq: 90, duration: 0.28, type: 'sine', gain: 0.2 })
    tone(c, { freq: 120, endFreq: 70, duration: 0.3, type: 'triangle', gain: 0.1 })
  },

  levelUp() {
    const c = getCtx()
    if (!c) return
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5]
    notes.forEach((f, i) =>
      tone(c, { freq: f, start: i * 0.09, duration: 0.28, type: 'triangle', gain: 0.14 }),
    )
    tone(c, { freq: 1568, start: 0.45, duration: 0.6, type: 'sine', gain: 0.1 })
  },

  click() {
    const c = getCtx()
    if (!c) return
    tone(c, { freq: 700, endFreq: 500, duration: 0.05, type: 'square', gain: 0.04 })
  },
}

export function vibrate(ms = 15) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(ms)
    } catch {
      /* ignore */
    }
  }
}
