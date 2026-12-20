import { useMemo, useState } from 'react'
import { ArrowLeft, ArrowUp, FastForward } from 'lucide-react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useProgressStore } from '../core/store/useProgressStore'
import { useHotkeys } from '../core/useHotkeys'
import type { HotkeyMap } from '../core/useHotkeys'
import type { ModeId, SessionResult } from '../core/types'
import { MIX_META, MODE_BY_ID, OPERATIONS } from '../games/mental-math/config'
import { iconButtonClass, KeyHint, SoundToggle, ThemeToggle } from './HeaderToggles'
import { Keycap } from './Keycap'

interface ProgressViewProps {
  onBack: () => void
}

type Filter = 'all' | ModeId

const CHART_WINDOW = 30

function formatDate(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

const tooltipStyle = {
  background: 'var(--card)',
  border: '1px solid var(--border)',
  borderRadius: 12,
  color: 'var(--fg)',
  fontSize: 12,
}

interface ChartPoint {
  n: number
  label: string
  accuracy: number
  avgTime: number
  targetTime: number
}

export function ProgressView({ onBack }: ProgressViewProps) {
  const sessions = useProgressStore((s) => s.sessions)
  const progress = useProgressStore((s) => s.progress)
  const [filter, setFilter] = useState<Filter>('all')

  const filtered = useMemo(
    () => (filter === 'all' ? sessions : sessions.filter((s) => s.operation === filter)),
    [sessions, filter],
  )

  const stats = useMemo(() => {
    const totalQ = filtered.reduce((n, s) => n + s.total, 0)
    const correct = filtered.reduce((n, s) => n + s.correct, 0)
    return {
      totalQ,
      bestCombo: filtered.reduce((m, s) => Math.max(m, s.bestCombo), 0),
      accuracy: totalQ > 0 ? (correct / totalQ) * 100 : null,
      fastest: filtered.length > 0 ? Math.min(...filtered.map((s) => s.avgTime)) : null,
    }
  }, [filtered])

  const chartData: ChartPoint[] = useMemo(
    () =>
      filtered.slice(-CHART_WINDOW).map((s, i) => ({
        n: i + 1,
        label: `${MODE_BY_ID[s.operation].name} L${s.level} · ${formatDate(s.date)}`,
        accuracy: Math.round(s.accuracy),
        avgTime: Number(s.avgTime.toFixed(2)),
        targetTime: s.targetTime,
      })),
    [filtered],
  )

  const list = useMemo(() => [...filtered].reverse(), [filtered])
  const accent = filter === 'all' ? '#7c8cff' : MODE_BY_ID[filter].hue

  const keys: HotkeyMap = { b: onBack, escape: onBack, l: () => setFilter('all'), [MIX_META.key]: () => setFilter('mix') }
  for (const o of OPERATIONS) keys[o.key] = () => setFilter(o.id)
  useHotkeys(keys)

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-4 pb-10 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-6">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button type="button" className={iconButtonClass} onClick={onBack} aria-label="Back to dashboard (B)" title="Back (B or Esc)">
            <ArrowLeft size={18} />
            <KeyHint label="B" />
          </button>
          <h1 className="text-2xl font-semibold tracking-tight">Progress</h1>
        </div>
        <div className="flex items-center gap-2">
          <SoundToggle />
          <ThemeToggle />
        </div>
      </header>

      <div className="mt-5 flex gap-2 overflow-x-auto pb-1">
        {(['all', ...OPERATIONS.map((o) => o.id), 'mix'] as Filter[]).map((f) => {
          const active = filter === f
          const label = f === 'all' ? 'All' : MODE_BY_ID[f].name
          const hotkey = f === 'all' ? 'L' : MODE_BY_ID[f].key.toUpperCase()
          return (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`shrink-0 touch-manipulation select-none rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                active
                  ? 'border-transparent text-[#0b0b0f]'
                  : 'border-[var(--border)] bg-[var(--card)] text-[var(--muted)] hover:text-[var(--fg)]'
              }`}
              style={active ? { background: f === 'all' ? '#7c8cff' : MODE_BY_ID[f].hue } : undefined}
            >
              <span className="inline-flex items-center gap-2">
                {label}
                <Keycap label={hotkey} size="sm" tone={active ? 'accent' : 'neutral'} />
              </span>
            </button>
          )
        })}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Questions" value={stats.totalQ.toLocaleString()} />
        <StatCard label="Best streak" value={stats.bestCombo > 0 ? `${stats.bestCombo}x` : '–'} />
        <StatCard label="Accuracy" value={stats.accuracy === null ? '–' : `${stats.accuracy.toFixed(1)}%`} />
        <StatCard label="Fastest avg" value={stats.fastest === null ? '–' : `${stats.fastest.toFixed(2)}s`} />
      </div>

      {filter !== 'all' && filter !== 'mix' && (
        <p className="num mt-3 text-sm text-[var(--muted)]">
          Current level: {progress[filter].level} · {progress[filter].passes}/2 passes
        </p>
      )}

      {filtered.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-[var(--border)] p-10 text-center text-sm text-[var(--muted)]">
          No rounds yet. Finish a round and your trends will show up here.
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <ChartCard title="Accuracy (%)" subtitle={`Last ${chartData.length} sessions`}>
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="n" hide />
                  <YAxis
                    domain={[0, 100]}
                    ticks={[0, 50, 90, 100]}
                    tick={{ fill: 'var(--muted)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    labelFormatter={(_l, p) => (p?.[0]?.payload as ChartPoint | undefined)?.label ?? ''}
                    formatter={(v) => [`${v}%`, 'Accuracy']}
                  />
                  <Line
                    type="monotone"
                    dataKey="accuracy"
                    stroke={accent}
                    strokeWidth={2.5}
                    dot={{ r: 2.5, fill: accent, strokeWidth: 0 }}
                    activeDot={{ r: 5 }}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Avg speed (s / question)" subtitle="Dashed line = level target">
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="n" hide />
                  <YAxis
                    domain={[0, 'auto']}
                    tick={{ fill: 'var(--muted)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    labelFormatter={(_l, p) => (p?.[0]?.payload as ChartPoint | undefined)?.label ?? ''}
                    formatter={(v, name) => [`${v}s`, name === 'targetTime' ? 'Target' : 'Avg time']}
                  />
                  <Line
                    type="monotone"
                    dataKey="targetTime"
                    stroke="var(--muted)"
                    strokeWidth={1.5}
                    strokeDasharray="5 4"
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="avgTime"
                    stroke={accent}
                    strokeWidth={2.5}
                    dot={{ r: 2.5, fill: accent, strokeWidth: 0 }}
                    activeDot={{ r: 5 }}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          <section className="mt-6">
            <h2 className="mb-2 text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
              Recent sessions
            </h2>
            <ul className="max-h-[26rem] min-w-0 divide-y divide-[var(--border)] overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--card)]">
              {list.map((s) => (
                <SessionRow key={s.id} s={s} />
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  )
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3">
      <div className="text-[10px] uppercase tracking-wider text-[var(--muted)]">{label}</div>
      <div className="num mt-1 text-2xl font-semibold">{value}</div>
    </div>
  )
}

function ChartCard({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle: string
  children: React.ReactNode
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
      <div className="mb-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="text-xs text-[var(--muted)]">{subtitle}</p>
      </div>
      {children}
    </div>
  )
}

function SessionRow({ s }: { s: SessionResult }) {
  const meta = MODE_BY_ID[s.operation]
  const badge = s.skipped
    ? { text: 'Skip +2', cls: 'bg-emerald-400/15 text-emerald-600 dark:text-emerald-300', icon: <FastForward size={11} /> }
    : s.leveledUp
      ? { text: 'Level up', cls: 'bg-emerald-400/15 text-emerald-600 dark:text-emerald-300', icon: <ArrowUp size={11} /> }
      : s.passed
        ? { text: 'Pass', cls: 'bg-[var(--card-2)] text-[var(--fg)]', icon: null }
        : { text: 'Retry', cls: 'bg-rose-400/10 text-rose-500 dark:text-rose-300', icon: null }
  return (
    <li className="flex items-center gap-2 px-3 py-2.5 text-sm sm:gap-3">
      <div className="w-12 shrink-0 leading-tight sm:w-20">
        <div className="text-xs font-medium">{formatDate(s.date)}</div>
        <div className="num hidden text-[11px] text-[var(--muted)] sm:block">{formatTime(s.date)}</div>
      </div>
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold"
          style={{ background: `${meta.hue}22`, color: meta.hue }}
        >
          {meta.symbol}
        </span>
        <span className="num truncate text-xs text-[var(--muted)]">
          {s.operation === 'mix' ? '~' : 'Lv '}
          {s.level}
        </span>
      </div>
      <span className="num shrink-0 text-right text-xs">
        {Math.round(s.accuracy)}%
        <span className="text-[var(--muted)]"> · {s.avgTime.toFixed(1)}s</span>
      </span>
      <span
        className={`inline-flex w-[4.25rem] shrink-0 items-center justify-center gap-1 rounded-full px-1.5 py-1 text-[10px] font-medium sm:w-[4.75rem] sm:text-[11px] ${badge.cls}`}
      >
        {badge.icon}
        {badge.text}
      </span>
    </li>
  )
}
