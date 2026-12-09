// User-configurable timer statistics: definitions, defaults and evaluation.
// Pure functions over Solve[] (newest first, as the timer pages load them).

import type { Solve } from '../stores/db/solves'
import { effectiveMs, formatMs, maxOf, minOf, splitDuration } from './stats'

export const CUSTOM_STAT_COLORS = ['primary', 'secondary', 'success', 'info', 'warning', 'error', 'neutral'] as const
export type CustomStatColor = typeof CUSTOM_STAT_COLORS[number]

export const CUSTOM_STAT_KINDS = [
  'single', 'average', 'rollingAverage', 'trend', 'percentile', 'stdDev', 'cv',
  'subX', 'subStreak', 'penaltyRate', 'count', 'practiceTime',
] as const
export type CustomStatKind = typeof CUSTOM_STAT_KINDS[number]

/** Which solves a stat looks at: all of them, the last N solves or the last N calendar days. */
export type CustomStatScope = 'all' | 'solves' | 'days'
export type CustomStatExtreme = 'best' | 'worst'
/** `wca` drops the best and worst 5% (at least one each) before the mean; `mean` keeps everything. */
export type CustomStatMethod = 'wca' | 'mean'

type CustomStatBase = {
  id: string
  color: CustomStatColor
  /** Optional user-given name; an automatic one is built when empty. */
  label?: string
  scope: CustomStatScope
  scopeCount: number
}

export type CustomStatSingle = CustomStatBase & { kind: 'single', extreme: CustomStatExtreme }
export type CustomStatAverage = CustomStatBase & {
  kind: 'average'
  /** Solves in the average; null averages every solve in scope (DNFs ignored). */
  size: number | null
  /** Which `size` solves to take: the most recent, the fastest or the slowest. */
  pick: 'latest' | 'best' | 'worst'
  method: CustomStatMethod
}
export type CustomStatRollingAverage = CustomStatBase & {
  kind: 'rollingAverage'
  extreme: CustomStatExtreme
  size: number
  method: CustomStatMethod
}
export type CustomStatStdDev = CustomStatBase & { kind: 'stdDev' }
export type CustomStatSubX = CustomStatBase & { kind: 'subX', thresholdMs: number }
export type CustomStatPenaltyRate = CustomStatBase & { kind: 'penaltyRate', penalty: 'dnf' | '+2' | 'any' }
/** Number of solves; only the `all` and `days` scopes make sense for it. */
export type CustomStatCount = CustomStatBase & { kind: 'count' }
/** Latest `size`-solve average minus the `size` solves before it (negative = faster). */
export type CustomStatTrend = CustomStatBase & { kind: 'trend', size: number, method: CustomStatMethod }
/** Nearest-rank percentile (1–99) of the times; DNFs rank as the slowest. 50 is the median. */
export type CustomStatPercentile = CustomStatBase & { kind: 'percentile', percentile: number }
/** Consecutive solves under a time: the run still going (`current`) or the longest one (`best`). */
export type CustomStatSubStreak = CustomStatBase & { kind: 'subStreak', thresholdMs: number, which: 'current' | 'best' }
/** Sum of the timed solving time (raw ms, DNFs included, +2 not added). */
export type CustomStatPracticeTime = CustomStatBase & { kind: 'practiceTime' }
/** Coefficient of variation: standard deviation / mean, as a percentage (DNFs ignored). */
export type CustomStatCv = CustomStatBase & { kind: 'cv' }

export type CustomStat =
  | CustomStatSingle
  | CustomStatAverage
  | CustomStatRollingAverage
  | CustomStatStdDev
  | CustomStatSubX
  | CustomStatPenaltyRate
  | CustomStatCount
  | CustomStatTrend
  | CustomStatPercentile
  | CustomStatSubStreak
  | CustomStatPracticeTime
  | CustomStatCv

export type CustomStatFormat = 'time' | 'percent' | 'count' | 'delta' | 'duration'

export type CustomStatResult = {
  /** ms for time stats, 0–100 for percentages; Infinity is a DNF; null when there's not enough data. */
  value: number | null
  format: CustomStatFormat
  /** For trends: whether the change is an improvement (`good`) or not (`bad`). */
  tone?: 'good' | 'bad'
  /** Solves the stat looked at (after applying the scope). */
  count: number
}

function newStatId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}

/** A fresh stat of `kind` with sensible defaults. */
export function createCustomStat(kind: CustomStatKind, base: Partial<CustomStatBase> = {}): CustomStat {
  const common: CustomStatBase = {
    id: base.id ?? newStatId(),
    color: base.color ?? 'neutral',
    label: base.label,
    scope: base.scope ?? 'all',
    scopeCount: base.scopeCount ?? 50,
  }
  switch (kind) {
    case 'single': return { ...common, kind, extreme: 'best' }
    case 'average': return { ...common, kind, size: 5, pick: 'latest', method: 'wca' }
    case 'rollingAverage': return { ...common, kind, extreme: 'best', size: 5, method: 'wca' }
    case 'stdDev': return { ...common, kind }
    case 'subX': return { ...common, kind, thresholdMs: 10_000 }
    case 'penaltyRate': return { ...common, kind, penalty: 'dnf' }
    case 'count': return { ...common, kind, scope: common.scope === 'solves' ? 'all' : common.scope }
    case 'trend': return { ...common, kind, size: 12, method: 'wca' }
    case 'percentile': return { ...common, kind, percentile: 50 }
    case 'subStreak': return { ...common, kind, thresholdMs: 10_000, which: 'current' }
    case 'practiceTime': return { ...common, kind }
    case 'cv': return { ...common, kind }
  }
}

/**
 * The layout shown before the user customizes anything: session overview on
 * the first row, then each personal-best average (left) beside its current one.
 */
export function defaultCustomStats(): CustomStat[] {
  const average = (size: number): CustomStatAverage => ({ ...createCustomStat('average'), size } as CustomStatAverage)
  const bestAverage = (size: number): CustomStatRollingAverage =>
    ({ ...createCustomStat('rollingAverage', { color: 'success' }), size } as CustomStatRollingAverage)
  return [
    createCustomStat('single', { color: 'primary' }),
    { ...createCustomStat('average'), size: null, method: 'mean' } as CustomStatAverage,
    bestAverage(5),
    average(5),
    bestAverage(12),
    average(12),
  ]
}

/** Validates a stored definition, filling any missing field; null when it can't be used. */
export function normalizeCustomStat(raw: unknown): CustomStat | null {
  if (!raw || typeof raw !== 'object') return null
  const value = raw as Partial<CustomStat>
  if (!value.kind || !CUSTOM_STAT_KINDS.includes(value.kind)) return null
  const stat = { ...createCustomStat(value.kind), ...value } as CustomStat
  if (!CUSTOM_STAT_COLORS.includes(stat.color)) stat.color = 'neutral'
  if (!['all', 'solves', 'days'].includes(stat.scope)) stat.scope = 'all'
  if (stat.kind === 'count' && stat.scope === 'solves') stat.scope = 'all'
  stat.scopeCount = Math.max(1, Math.floor(Number(stat.scopeCount) || 1))
  if (stat.kind === 'percentile') stat.percentile = Math.min(99, Math.max(1, Math.round(Number(stat.percentile) || 50)))
  return stat
}

// --- Evaluation -----------------------------------------------------------

function byTime(a: number, b: number): number {
  return a === b ? 0 : a - b
}

/** Solves the stat should consider, newest first. */
export function scopeSolves(solves: Solve[], stat: Pick<CustomStat, 'scope' | 'scopeCount'>, now = Date.now()): Solve[] {
  if (stat.scope === 'solves') return solves.slice(0, stat.scopeCount)
  if (stat.scope === 'days') {
    const cutoff = new Date(now)
    cutoff.setHours(0, 0, 0, 0)
    cutoff.setDate(cutoff.getDate() - (stat.scopeCount - 1))
    return solves.filter((s) => s.createdAt >= cutoff.getTime())
  }
  return solves
}

/** Plain mean; any DNF makes it a DNF. */
function meanOfTimes(values: number[]): number | null {
  if (!values.length) return null
  if (values.some((v) => !isFinite(v))) return Infinity
  return values.reduce((a, b) => a + b, 0) / values.length
}

/** WCA-style average: trims ceil(5%) from each end (plain mean below 3 solves). */
function wcaAverageOfTimes(values: number[]): number | null {
  if (values.length < 3) return meanOfTimes(values)
  const trim = Math.ceil(values.length * 0.05)
  const sorted = [...values].sort(byTime)
  return meanOfTimes(sorted.slice(trim, sorted.length - trim))
}

function averageOfTimes(values: number[], method: CustomStatMethod): number | null {
  return method === 'wca' ? wcaAverageOfTimes(values) : meanOfTimes(values)
}

function percent(part: number, total: number): number | null {
  return total ? (part / total) * 100 : null
}

function stdDevOf(values: number[]): number {
  const mean = values.reduce((a, b) => a + b, 0) / values.length
  return Math.sqrt(values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / values.length)
}

function evaluate(stat: CustomStat, solves: Solve[]): number | null {
  const times = solves.map(effectiveMs)
  switch (stat.kind) {
    case 'single': {
      if (!times.length) return null
      const finite = times.filter(isFinite)
      if (!finite.length) return Infinity
      return stat.extreme === 'best' ? minOf(finite) : maxOf(finite)
    }
    case 'average': {
      if (stat.size === null) return averageOfTimes(times.filter(isFinite), stat.method)
      if (times.length < stat.size) return null
      if (stat.pick === 'latest') return averageOfTimes(times.slice(0, stat.size), stat.method)
      const sorted = [...times].sort(byTime)
      const picked = stat.pick === 'best' ? sorted.slice(0, stat.size) : sorted.slice(-stat.size)
      return averageOfTimes(picked, stat.method)
    }
    case 'rollingAverage': {
      if (times.length < stat.size) return null
      let result: number | null = null
      for (let i = 0; i + stat.size <= times.length; i++) {
        const avg = averageOfTimes(times.slice(i, i + stat.size), stat.method)
        if (avg === null) continue
        if (result === null || (stat.extreme === 'best' ? avg < result : avg > result)) result = avg
      }
      return result
    }
    case 'stdDev': {
      const finite = times.filter(isFinite)
      return finite.length < 2 ? null : stdDevOf(finite)
    }
    case 'cv': {
      const finite = times.filter(isFinite)
      if (finite.length < 2) return null
      return (stdDevOf(finite) / (finite.reduce((a, b) => a + b, 0) / finite.length)) * 100
    }
    case 'trend': {
      if (times.length < stat.size * 2) return null
      const current = averageOfTimes(times.slice(0, stat.size), stat.method)
      const previous = averageOfTimes(times.slice(stat.size, stat.size * 2), stat.method)
      if (current === null || previous === null || !isFinite(current) || !isFinite(previous)) return null
      return current - previous
    }
    case 'percentile': {
      if (!times.length) return null
      const sorted = [...times].sort(byTime)
      return sorted[Math.max(0, Math.ceil((stat.percentile / 100) * sorted.length) - 1)]!
    }
    case 'subStreak': {
      const hits = times.map((v) => v < stat.thresholdMs)
      if (stat.which === 'current') {
        const firstMiss = hits.indexOf(false)
        return firstMiss === -1 ? hits.length : firstMiss
      }
      let best = 0
      let run = 0
      for (const hit of hits) {
        run = hit ? run + 1 : 0
        best = Math.max(best, run)
      }
      return best
    }
    case 'practiceTime':
      return solves.reduce((total, s) => total + s.ms, 0)
    case 'subX':
      return percent(times.filter((v) => v < stat.thresholdMs).length, times.length)
    case 'penaltyRate':
      return percent(
        solves.filter((s) => (stat.penalty === 'any' ? s.penalty !== 'none' : s.penalty === stat.penalty)).length,
        solves.length,
      )
    case 'count':
      return solves.length
  }
}

/** How each kind's value is displayed. */
const FORMAT_BY_KIND: Record<CustomStatKind, CustomStatFormat> = {
  single: 'time',
  average: 'time',
  rollingAverage: 'time',
  trend: 'delta',
  percentile: 'time',
  stdDev: 'time',
  cv: 'percent',
  subX: 'percent',
  subStreak: 'count',
  penaltyRate: 'percent',
  count: 'count',
  practiceTime: 'duration',
}

/** Evaluates `stat` over `solves` (newest first). */
export function computeCustomStat(stat: CustomStat, solves: Solve[], now = Date.now()): CustomStatResult {
  const scoped = scopeSolves(solves, stat, now)
  const value = evaluate(stat, scoped)
  const tone = stat.kind === 'trend' && value ? (value < 0 ? 'good' : 'bad') : undefined
  return { value, format: FORMAT_BY_KIND[stat.kind], tone, count: scoped.length }
}

/** Display string for a stat result. */
export function formatCustomStatResult(result: CustomStatResult): string {
  if (result.format === 'count') return String(result.value ?? 0)
  if (result.format === 'delta') {
    if (result.value === null) return '—'
    if (Math.round(result.value / 10) === 0) return '±0.00'
    return `${result.value < 0 ? '-' : '+'}${formatMs(Math.abs(result.value))}`
  }
  if (result.format === 'duration') {
    const { hours, minutes, seconds } = splitDuration(result.value ?? 0)
    if (hours) return `${hours}h ${String(minutes).padStart(2, '0')}m`
    if (minutes) return `${minutes}m ${String(seconds).padStart(2, '0')}s`
    return `${seconds}s`
  }
  if (result.format === 'percent') {
    if (result.value === null) return '—'
    return `${Number.isInteger(result.value) ? result.value : result.value.toFixed(1)}%`
  }
  return formatMs(result.value)
}

/** Tile classes for each color: tinted background, ring and text. */
export const CUSTOM_STAT_TILE_CLASSES: Record<CustomStatColor, string> = {
  primary: 'bg-primary/10 ring-primary/25 text-primary',
  secondary: 'bg-secondary/10 ring-secondary/25 text-secondary',
  success: 'bg-success/10 ring-success/25 text-success',
  info: 'bg-info/10 ring-info/25 text-info',
  warning: 'bg-warning/10 ring-warning/25 text-warning',
  error: 'bg-error/10 ring-error/25 text-error',
  neutral: 'bg-elevated/50 ring-default text-highlighted',
}

/** Solid swatch classes for the color picker. */
export const CUSTOM_STAT_SWATCH_CLASSES: Record<CustomStatColor, string> = {
  primary: 'bg-primary',
  secondary: 'bg-secondary',
  success: 'bg-success',
  info: 'bg-info',
  warning: 'bg-warning',
  error: 'bg-error',
  neutral: 'bg-inverted',
}
