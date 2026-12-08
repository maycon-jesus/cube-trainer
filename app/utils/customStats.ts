// User-configurable timer statistics: definitions, defaults and evaluation.
// Pure functions over Solve[] (newest first, as the timer pages load them).

import type { Solve } from '../stores/db/solves'
import { effectiveMs, formatMs } from './stats'

export const CUSTOM_STAT_COLORS = ['primary', 'secondary', 'success', 'info', 'warning', 'error', 'neutral'] as const
export type CustomStatColor = typeof CUSTOM_STAT_COLORS[number]

export const CUSTOM_STAT_KINDS = ['single', 'average', 'rollingAverage', 'stdDev', 'subX', 'penaltyRate', 'count'] as const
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

export type CustomStat =
  | CustomStatSingle
  | CustomStatAverage
  | CustomStatRollingAverage
  | CustomStatStdDev
  | CustomStatSubX
  | CustomStatPenaltyRate
  | CustomStatCount

export type CustomStatResult = {
  /** ms for time stats, 0–100 for percentages; Infinity is a DNF; null when there's not enough data. */
  value: number | null
  format: 'time' | 'percent' | 'count'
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
  }
}

/** The layout shown before the user customizes anything. */
export function defaultCustomStats(): CustomStat[] {
  return [
    { ...createCustomStat('single'), color: 'primary' } as CustomStatSingle,
    { ...createCustomStat('average'), size: null, method: 'mean' } as CustomStatAverage,
    { ...createCustomStat('average'), size: 5 } as CustomStatAverage,
    { ...createCustomStat('average'), size: 12 } as CustomStatAverage,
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

function evaluate(stat: CustomStat, solves: Solve[]): number | null {
  const times = solves.map(effectiveMs)
  switch (stat.kind) {
    case 'single': {
      if (!times.length) return null
      const finite = times.filter(isFinite)
      if (!finite.length) return Infinity
      return stat.extreme === 'best' ? Math.min(...finite) : Math.max(...finite)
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
      if (finite.length < 2) return null
      const mean = finite.reduce((a, b) => a + b, 0) / finite.length
      const variance = finite.reduce((acc, v) => acc + (v - mean) ** 2, 0) / finite.length
      return Math.sqrt(variance)
    }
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

/** Evaluates `stat` over `solves` (newest first). */
export function computeCustomStat(stat: CustomStat, solves: Solve[], now = Date.now()): CustomStatResult {
  const scoped = scopeSolves(solves, stat, now)
  return {
    value: evaluate(stat, scoped),
    format: stat.kind === 'count' ? 'count' : stat.kind === 'subX' || stat.kind === 'penaltyRate' ? 'percent' : 'time',
    count: scoped.length,
  }
}

/** Display string for a stat result. */
export function formatCustomStatResult(result: CustomStatResult): string {
  if (result.format === 'count') return String(result.value ?? 0)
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
