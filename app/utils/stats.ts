// Speedcubing statistics: time formatting, WCA averages and the aggregations
// behind the statistics dashboard (app/pages/stats.vue).
//
// Everything here is a pure function over Solve[]. Unless stated otherwise,
// inputs may come in any order; functions that care sort a copy themselves.

import type { Solve } from '../stores/db/solves'

const DAY_MS = 24 * 60 * 60 * 1000

// ===========================================================================
// Solve times & formatting
// ===========================================================================

/** Effective time of a solve in ms, applying its penalty. DNF -> Infinity. */
export function effectiveMs(solve: Solve): number {
  if (solve.penalty === 'dnf') return Infinity
  if (solve.penalty === '+2') return solve.ms + 2000
  return solve.ms
}

/** Formats milliseconds as `s.cc` or `m:ss.cc`. */
export function formatMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !isFinite(ms)) return ms === Infinity ? 'DNF' : '—'
  const totalCs = Math.round(ms / 10)
  const cs = totalCs % 100
  const totalS = Math.floor(totalCs / 100)
  const s = totalS % 60
  const m = Math.floor(totalS / 60)
  const cc = cs.toString().padStart(2, '0')
  if (m > 0) return `${m}:${s.toString().padStart(2, '0')}.${cc}`
  return `${s}.${cc}`
}

/**
 * Parses a user-typed time (`s`, `s.cc`, `m:ss.cc`) into ms, or null when it
 * can't be read. Accepts `.` or `,` as the decimal separator; fractions of any
 * length are read as ms (1-3 digits, padded/truncated to hundredths precision).
 */
export function parseTimeToMs(input: string): number | null {
  const match = input.trim().match(/^(?:(\d+):)?(\d+)(?:[.,](\d{1,3}))?$/)
  if (!match) return null
  const minutes = match[1] ? parseInt(match[1], 10) : 0
  const seconds = parseInt(match[2]!, 10)
  const cs = match[3] ? parseInt(match[3].padEnd(2, '0').slice(0, 2), 10) : 0
  return (minutes * 60 + seconds) * 1000 + cs * 10
}

/**
 * Formats a right-to-left digit buffer (timer-style time entry) as it's
 * typed: the last two digits are centiseconds, the next two seconds, the rest
 * minutes — e.g. `1234` -> `12.34`, `12345` -> `1:23.45`. Empty stays empty.
 */
export function formatTimeDigits(digits: string): string {
  if (!digits) return ''
  const n = digits.padStart(3, '0')
  const cc = n.slice(-2)
  const s = n.slice(-4, -2)
  const m = n.slice(0, -4)
  if (m) return `${parseInt(m, 10)}:${s.padStart(2, '0')}.${cc}`
  return `${parseInt(s, 10)}.${cc}`
}

/** Splits a duration in ms into whole hours, minutes and seconds. */
export function splitDuration(ms: number): { hours: number; minutes: number; seconds: number } {
  const totalS = Math.max(0, Math.floor(ms / 1000))
  return {
    hours: Math.floor(totalS / 3600),
    minutes: Math.floor(totalS / 60) % 60,
    seconds: totalS % 60,
  }
}

/** Display string for a single solve, including its penalty. */
export function formatSolve(solve: Solve): string {
  if (solve.penalty === 'dnf') return 'DNF'
  const base = formatMs(effectiveMs(solve))
  return solve.penalty === '+2' ? `${base}+` : base
}

// ===========================================================================
// WCA averages
// ===========================================================================

/** How many solves a WCA AoN drops from each end (5%, at least one). */
function trimSizeOf(n: number): number {
  return Math.ceil(n * 0.05)
}

/**
 * WCA average of `n`: drop the best and worst, mean the rest. Needs at least
 * `n` solves. More than one DNF among the trimmed set makes it a DNF.
 * Uses the first `n` solves (pass them newest first for a "current" average).
 * Returns a number (ms), Infinity for DNF, or null when not enough solves.
 */
export function averageOf(solves: Solve[], n: number): number | null {
  if (solves.length < n) return null
  const trimSize = trimSizeOf(n)
  const sorted = solves.slice(0, n).map(effectiveMs).sort((a, b) => a - b)
  const trimmed = sorted.slice(trimSize, -trimSize)
  if (trimmed.some((v) => !isFinite(v))) return Infinity
  return trimmed.reduce((a, b) => a + b, 0) / trimmed.length
}

/** A single stat-tile entry (label like `mo3`/`ao5` and its value, null when not enough solves). */
export type AverageEntry = { label: string; value: number | null }

/**
 * Standard training rolling stats over `solves` (newest first): mo3 (plain
 * mean of 3 — the speedcubing convention for 3, since a trimmed "ao3" would
 * just be the median) plus ao5/ao12, and ao100 once there are enough solves.
 */
export function trainingAverages(solves: Solve[]): AverageEntry[] {
  return [
    { label: 'mo3', value: solves.length >= 3 ? meanOf(solves.slice(0, 3)) : null },
    ...[5, 12, 100]
      .map((n) => ({ label: `ao${n}`, value: averageOf(solves, n) }))
      .filter((avg) => avg.label !== 'ao100' || avg.value !== null),
  ]
}

/** Arithmetic mean over all solves (DNFs make it Infinity). */
export function meanOf(solves: Solve[]): number | null {
  if (solves.length === 0) return null
  const vals = solves.map(effectiveMs)
  if (vals.some((v) => !isFinite(v))) return Infinity
  return vals.reduce((a, b) => a + b, 0) / vals.length
}

/**
 * Smallest value, or null for an empty list. A plain loop instead of
 * `Math.min(...values)`, which overflows the call stack on large arrays.
 */
export function minOf(values: readonly number[]): number | null {
  if (!values.length) return null
  let min = values[0]!
  for (let i = 1; i < values.length; i++) if (values[i]! < min) min = values[i]!
  return min
}

/** Largest value, or null for an empty list (see `minOf`). */
export function maxOf(values: readonly number[]): number | null {
  if (!values.length) return null
  let max = values[0]!
  for (let i = 1; i < values.length; i++) if (values[i]! > max) max = values[i]!
  return max
}

/** Best (lowest) effective time, ignoring DNFs. */
export function bestOf(solves: Solve[]): number | null {
  return minOf(solves.map(effectiveMs).filter(isFinite))
}

/** Index of the first element >= `value` in an ascending array. */
function lowerBound(sorted: number[], value: number): number {
  let lo = 0
  let hi = sorted.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (sorted[mid]! < value) lo = mid + 1
    else hi = mid
  }
  return lo
}

/**
 * WCA AoN ending at every solve of `asc` (oldest -> newest): entry `i` is the
 * average of solves `i-n+1..i`, null while fewer than `n` solves exist and
 * Infinity when it's a DNF. Keeps a sorted sliding window, so it stays cheap
 * even for ao1000 over thousands of solves.
 */
const rollingCache = new WeakMap<Solve[], Map<number, (number | null)[]>>()

export function rollingAverages(asc: Solve[], n: number): (number | null)[] {
  let bySize = rollingCache.get(asc)
  if (!bySize) rollingCache.set(asc, (bySize = new Map()))
  if (!bySize.has(n)) bySize.set(n, computeRollingAverages(asc, n))
  return bySize.get(n)!
}

function computeRollingAverages(asc: Solve[], n: number): (number | null)[] {
  const out: (number | null)[] = new Array(asc.length).fill(null)
  if (n < 1 || asc.length < n) return out
  const trim = trimSizeOf(n)
  const kept = n - 2 * trim
  const values = asc.map(effectiveMs)
  const window: number[] = []
  // Running sum of the finite values in the window: the kept middle is that
  // minus the trimmed ends, so each step costs O(trim) instead of O(n).
  let finiteSum = 0

  for (let i = 0; i < values.length; i++) {
    const value = values[i]!
    window.splice(lowerBound(window, value), 0, value)
    if (isFinite(value)) finiteSum += value
    if (i >= n) {
      const old = values[i - n]!
      window.splice(lowerBound(window, old), 1)
      if (isFinite(old)) finiteSum -= old
    }
    if (i < n - 1) continue
    // Sorted ascending with DNFs (Infinity) last: the slowest kept value tells it all.
    if (!isFinite(window[n - trim - 1]!)) {
      out[i] = Infinity
      continue
    }
    let trimmed = 0
    for (let j = 0; j < trim; j++) trimmed += window[j]!
    for (let j = n - trim; j < n; j++) if (isFinite(window[j]!)) trimmed += window[j]!
    out[i] = (finiteSum - trimmed) / kept
  }
  return out
}

export type AverageStat = {
  n: number
  /** AoN of the most recent `n` solves. */
  current: number | null
  /** Best rolling AoN ever. */
  best: number | null
  /** When the best AoN was completed (timestamp of its last solve). */
  bestAt: number | null
}

/** Current and best rolling AoN for each size in `sizes`. */
export function averageStats(solves: Solve[], sizes: number[] = [5, 12, 50, 100, 1000]): AverageStat[] {
  const asc = chronological(solves)
  return sizes.map((n) => {
    const rolling = rollingAverages(asc, n)
    let best: number | null = null
    let bestAt: number | null = null
    rolling.forEach((avg, i) => {
      if (avg === null || !isFinite(avg)) return
      if (best === null || avg < best) {
        best = avg
        bestAt = asc[i]!.createdAt
      }
    })
    return { n, current: rolling.at(-1) ?? null, best, bestAt }
  })
}

/** Best (lowest) rolling AoN across every consecutive window of `n` solves. */
export function bestRollingAverage(solves: Solve[], n: number): number | null {
  return averageStats(solves, [n])[0]!.best
}

// ===========================================================================
// Shared helpers
// ===========================================================================

/** Local midnight timestamp for a given epoch ms. */
export function startOfDay(ts: number): number {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

/** Number of whole days between two local midnights. */
function daysBetween(a: number, b: number): number {
  return Math.round((startOfDay(b) - startOfDay(a)) / DAY_MS)
}

/**
 * Caches a derived value per solves array. The dashboard hands the same array
 * to many cards, so heavy work (sorting a million solves) runs once per data
 * change. Results are shared: treat them as read-only.
 */
function memoBySolves<T>(compute: (solves: Solve[]) => T): (solves: Solve[]) => T {
  const cache = new WeakMap<Solve[], T>()
  return (solves) => {
    if (cache.has(solves)) return cache.get(solves)!
    const value = compute(solves)
    cache.set(solves, value)
    return value
  }
}

/** Solves sorted oldest -> newest. Shared and cached per input array: don't mutate it. */
export const chronological = memoBySolves((solves: Solve[]): Solve[] => {
  // The page keeps solves newest first, so most calls only need a reversal.
  let asc = true
  let desc = true
  for (let i = 1; i < solves.length && (asc || desc); i++) {
    const delta = solves[i]!.createdAt - solves[i - 1]!.createdAt
    if (delta < 0) asc = false
    if (delta > 0) desc = false
  }
  if (asc) return solves.slice()
  if (desc) return solves.slice().reverse()
  return [...solves].sort((a, b) => a.createdAt - b.createdAt)
})

/** Effective times that are real (not DNF), paired with their timestamp, oldest first. */
export function finitePoints(solves: Solve[]): { createdAt: number, ms: number }[] {
  return chronological(solves)
    .map((s) => ({ createdAt: s.createdAt, ms: effectiveMs(s) }))
    .filter((p) => isFinite(p.ms))
}

function mean(values: number[]): number | null {
  if (!values.length) return null
  return values.reduce((a, b) => a + b, 0) / values.length
}

/** Mean after dropping the fastest and slowest 5% — robust against stray outliers. */
function trimmedMean(values: number[]): number | null {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const trim = values.length >= 5 ? trimSizeOf(values.length) : 0
  return mean(sorted.slice(trim, sorted.length - trim))
}

/** Linear-interpolated percentile (`p` in 0..1) of an ascending array. */
export function percentile(sorted: number[], p: number): number | null {
  if (!sorted.length) return null
  const idx = (sorted.length - 1) * Math.min(1, Math.max(0, p))
  const lo = Math.floor(idx)
  const hi = Math.ceil(idx)
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (idx - lo)
}

// ===========================================================================
// Summary
// ===========================================================================

export type Summary = {
  count: number
  /** Solves with a real time (not DNF). */
  finiteCount: number
  dnfCount: number
  plus2Count: number
  /** Share of solves with any penalty (0..1). */
  penaltyRate: number
  dnfRate: number
  /** Mean of the non-DNF effective times. */
  mean: number | null
  median: number | null
  p25: number | null
  p75: number | null
  best: number | null
  worst: number | null
  /** Population standard deviation of the non-DNF times. */
  stdDev: number | null
  /** Coefficient of variation (stdDev / mean): lower means more consistent. */
  cv: number | null
  /** Raw time on the timer, all solves (penalties excluded). */
  totalMs: number
  firstAt: number | null
  lastAt: number | null
}

export const summarize = memoBySolves((solves: Solve[]): Summary => {
  let dnfCount = 0
  let plus2Count = 0
  let totalMs = 0
  let firstAt: number | null = null
  let lastAt: number | null = null
  const times: number[] = []

  for (const solve of solves) {
    if (solve.penalty === 'dnf') dnfCount++
    else if (solve.penalty === '+2') plus2Count++
    totalMs += solve.ms
    const ms = effectiveMs(solve)
    if (isFinite(ms)) times.push(ms)
    if (firstAt === null || solve.createdAt < firstAt) firstAt = solve.createdAt
    if (lastAt === null || solve.createdAt > lastAt) lastAt = solve.createdAt
  }

  times.sort((a, b) => a - b)
  const avg = mean(times)
  let stdDev: number | null = null
  if (avg !== null && times.length >= 2) {
    stdDev = Math.sqrt(times.reduce((sum, t) => sum + (t - avg) ** 2, 0) / times.length)
  }
  const count = solves.length

  return {
    count,
    finiteCount: times.length,
    dnfCount,
    plus2Count,
    penaltyRate: count ? (dnfCount + plus2Count) / count : 0,
    dnfRate: count ? dnfCount / count : 0,
    mean: avg,
    median: percentile(times, 0.5),
    p25: percentile(times, 0.25),
    p75: percentile(times, 0.75),
    best: times[0] ?? null,
    worst: times.at(-1) ?? null,
    stdDev,
    cv: stdDev !== null && avg ? stdDev / avg : null,
    totalMs,
    firstAt,
    lastAt,
  }
})

export type ConsistencyLevel = 'high' | 'good' | 'moderate' | 'low'

/** Buckets a coefficient of variation into a human-friendly consistency level. */
export function consistencyLevel(cv: number): ConsistencyLevel {
  if (cv < 0.08) return 'high'
  if (cv < 0.12) return 'good'
  if (cv < 0.18) return 'moderate'
  return 'low'
}

// ===========================================================================
// Practice days & streaks
// ===========================================================================

export type PracticeStreaks = {
  /** Back-to-back practice days ending today or yesterday (0 once broken). */
  current: number
  longest: number
  /** Distinct calendar days with at least one solve. */
  activeDays: number
}

/** Local midnight of the Monday that starts the week of `ts`. */
export function startOfWeek(ts: number): number {
  const d = new Date(startOfDay(ts))
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d.getTime()
}

export function practiceStreaks(solves: Solve[], now = Date.now()): PracticeStreaks {
  const days = [...new Set(solves.map((s) => startOfDay(s.createdAt)))].sort((a, b) => a - b)
  if (!days.length) return { current: 0, longest: 0, activeDays: 0 }

  let longest = 1
  let run = 1
  for (let i = 1; i < days.length; i++) {
    run = daysBetween(days[i - 1]!, days[i]!) === 1 ? run + 1 : 1
    longest = Math.max(longest, run)
  }

  // `run` now holds the streak ending on the last practice day; it only counts
  // as current while it can still be extended today.
  const current = daysBetween(days.at(-1)!, now) <= 1 ? run : 0
  return { current, longest, activeDays: days.length }
}

// ===========================================================================
// Sub-X goal
// ===========================================================================

export type SubXStats = {
  /** Consecutive sub-X solves counting back from the newest. */
  current: number
  /** Longest run of consecutive sub-X solves. */
  best: number
  /** Distinct days touched by the current run. */
  days: number
  /** Total sub-X solves. */
  hits: number
  /** Share of all solves that were sub-X (0..1). */
  rate: number
}

export function subXStats(solves: Solve[], thresholdMs: number): SubXStats {
  const asc = chronological(solves)
  const hit = asc.map((s) => effectiveMs(s) < thresholdMs)

  let best = 0
  let run = 0
  let hits = 0
  for (const ok of hit) {
    if (ok) hits++
    run = ok ? run + 1 : 0
    best = Math.max(best, run)
  }

  let current = 0
  const currentDays = new Set<number>()
  for (let i = asc.length - 1; i >= 0 && hit[i]; i--) {
    current++
    currentDays.add(startOfDay(asc[i]!.createdAt))
  }

  return { current, best, days: currentDays.size, hits, rate: asc.length ? hits / asc.length : 0 }
}

/**
 * A sensible sub-X target in whole seconds: the median rounded down to a
 * step that fits the puzzle's time scale, so it's reachable but a stretch.
 */
export function suggestedSubX(solves: Solve[]): number | null {
  const median = summarize(solves).median
  if (median === null) return null
  const seconds = median / 1000
  const step = seconds < 30 ? 1 : seconds < 120 ? 5 : seconds < 600 ? 15 : 60
  return Math.max(step, Math.floor(seconds / step) * step)
}

// ===========================================================================
// Practice rhythm (time of day & weekday)
// ===========================================================================

export type DayPeriodKey = 'night' | 'morning' | 'afternoon' | 'evening'

export type RhythmBucket<K> = { key: K, avg: number | null, count: number }

export type Extremes<K> = {
  best: RhythmBucket<K> | null
  worst: RhythmBucket<K> | null
  /** How much faster the best bucket is vs the worst, as a fraction (0..1). */
  boost: number | null
}

export type PracticeRhythm = {
  hours: RhythmBucket<number>[]
  periods: RhythmBucket<DayPeriodKey>[]
  /** 0 = Sunday … 6 = Saturday. */
  weekdays: RhythmBucket<number>[]
  period: Extremes<DayPeriodKey>
  weekday: Extremes<number>
}

export const DAY_PERIODS: DayPeriodKey[] = ['night', 'morning', 'afternoon', 'evening']

function periodOfHour(hour: number): DayPeriodKey {
  if (hour < 6) return 'night'
  if (hour < 12) return 'morning'
  if (hour < 18) return 'afternoon'
  return 'evening'
}

/** Best/worst bucket among those with enough solves to be meaningful. */
function extremes<K>(buckets: RhythmBucket<K>[], minCount: number): Extremes<K> {
  const eligible = buckets.filter((b): b is RhythmBucket<K> & { avg: number } => b.avg !== null && b.count >= minCount)
  if (eligible.length < 2) return { best: eligible[0] ?? null, worst: null, boost: null }
  const best = eligible.reduce((a, b) => (b.avg < a.avg ? b : a))
  const worst = eligible.reduce((a, b) => (b.avg > a.avg ? b : a))
  return { best, worst, boost: worst.avg > 0 ? (worst.avg - best.avg) / worst.avg : null }
}

export function practiceRhythm(solves: Solve[]): PracticeRhythm {
  const hourSum = new Array<number>(24).fill(0)
  const hourCount = new Array<number>(24).fill(0)
  const daySum = new Array<number>(7).fill(0)
  const dayCount = new Array<number>(7).fill(0)

  for (const s of solves) {
    const ms = effectiveMs(s)
    if (!isFinite(ms)) continue
    const date = new Date(s.createdAt)
    hourSum[date.getHours()]! += ms
    hourCount[date.getHours()]!++
    daySum[date.getDay()]! += ms
    dayCount[date.getDay()]!++
  }

  const bucket = <K>(key: K, sum: number, count: number): RhythmBucket<K> =>
    ({ key, count, avg: count ? sum / count : null })

  const hours = hourSum.map((sum, h) => bucket(h, sum, hourCount[h]!))
  const weekdays = daySum.map((sum, d) => bucket(d, sum, dayCount[d]!))
  const periods = DAY_PERIODS.map((key) => {
    const inPeriod = hours.filter((h) => periodOfHour(h.key) === key)
    const count = inPeriod.reduce((a, h) => a + h.count, 0)
    const sum = inPeriod.reduce((a, h) => a + (h.avg ?? 0) * h.count, 0)
    return bucket(key, sum, count)
  })

  const total = hourCount.reduce((a, b) => a + b, 0)
  const minCount = Math.max(5, Math.ceil(total * 0.05))

  return {
    hours,
    periods,
    weekdays,
    period: extremes(periods, minCount),
    weekday: extremes(weekdays, minCount),
  }
}

// ===========================================================================
// Distribution (histogram)
// ===========================================================================

export type HistogramBin = { start: number, end: number, count: number }

const NICE_STEPS_MS = [100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 15000, 30000, 60000, 120000, 300000]

/**
 * Histogram of non-DNF times with round bin widths. With enough data the
 * range is clipped to the 2nd–98th percentile so a single disaster solve
 * doesn't squash every other bar; clipped times land in the edge bins.
 */
export function distribution(solves: Solve[], targetBins = 14): HistogramBin[] {
  const times = solves.map(effectiveMs).filter(isFinite).sort((a, b) => a - b)
  if (times.length < 5) return []
  const clip = times.length >= 30
  const lo = clip ? percentile(times, 0.02)! : times[0]!
  const hi = clip ? percentile(times, 0.98)! : times.at(-1)!
  if (hi - lo < 1) return [{ start: lo, end: hi, count: times.length }]

  const raw = (hi - lo) / targetBins
  const step = NICE_STEPS_MS.find((s) => s >= raw) ?? raw
  const start = Math.floor(lo / step) * step
  const binCount = Math.max(1, Math.ceil((hi - start) / step) || 1)
  const bins: HistogramBin[] = Array.from({ length: binCount }, (_, i) => ({
    start: start + i * step,
    end: start + (i + 1) * step,
    count: 0,
  }))
  for (const t of times) {
    const idx = Math.min(binCount - 1, Math.max(0, Math.floor((t - start) / step)))
    bins[idx]!.count++
  }
  return bins
}

// ===========================================================================
// Progress over time
// ===========================================================================

export type Period = 'week' | 'month' | 'year' | 'all'

const PERIOD_MS: Record<Exclude<Period, 'all'>, number> = {
  week: 7 * DAY_MS,
  month: 30 * DAY_MS,
  year: 365 * DAY_MS,
}

export type ProgressPoint = {
  createdAt: number
  /** 1-based position of the solve among all filtered solves. */
  index: number
  /** Effective time, null for a DNF. */
  ms: number | null
  /** Rolling ao12 / ao50 ending at this solve (null when missing or DNF). */
  ao12: number | null
  ao50: number | null
}

/**
 * Every solve inside the trailing period with its rolling ao12/ao50. The
 * averages are computed over the whole history, so the first points of a
 * period already carry a full window.
 */
export function progressSeries(solves: Solve[], period: Period, now = Date.now()): ProgressPoint[] {
  const asc = chronological(solves)
  const ao12 = rollingAverages(asc, 12)
  const ao50 = rollingAverages(asc, 50)
  const finiteOrNull = (v: number | null | undefined) => (v !== null && v !== undefined && isFinite(v) ? v : null)
  const cutoff = period === 'all' ? -Infinity : now - PERIOD_MS[period]

  const points: ProgressPoint[] = []
  asc.forEach((solve, i) => {
    if (solve.createdAt < cutoff) return
    points.push({
      createdAt: solve.createdAt,
      index: i + 1,
      ms: finiteOrNull(effectiveMs(solve)),
      ao12: finiteOrNull(ao12[i]),
      ao50: finiteOrNull(ao50[i]),
    })
  })
  return points
}

export type Trend = {
  /** Solves in each compared block. */
  size: number
  recent: number
  previous: number
  /** (recent - previous) / previous: negative means getting faster. */
  delta: number
}

/**
 * Compares the trimmed mean of the latest block of solves with the block
 * right before it (up to 50 solves each, at least 10).
 */
export function recentTrend(solves: Solve[], maxSize = 50): Trend | null {
  const times = finitePoints(solves).map((p) => p.ms)
  const size = Math.min(maxSize, Math.floor(times.length / 2))
  if (size < 10) return null
  const recent = trimmedMean(times.slice(-size))!
  const previous = trimmedMean(times.slice(-2 * size, -size))!
  return { size, recent, previous, delta: (recent - previous) / previous }
}

// ===========================================================================
// Warm-up effect
// ===========================================================================

export type WarmUp = {
  /** Solves per day counted as warm-up. */
  firstN: number
  first: number
  rest: number
  /** How much slower the warm-up solves are, as a fraction (negative = faster). */
  delta: number
}

/**
 * Compares the first `firstN` solves of each practice day with the rest of
 * that day's solves. Needs a few days of data to say anything.
 */
export function warmUpEffect(solves: Solve[], firstN = 3): WarmUp | null {
  const byDay = new Map<number, number[]>()
  for (const p of finitePoints(solves)) {
    const key = startOfDay(p.createdAt)
    const list = byDay.get(key)
    if (list) list.push(p.ms)
    else byDay.set(key, [p.ms])
  }

  const first: number[] = []
  const rest: number[] = []
  let days = 0
  for (const times of byDay.values()) {
    if (times.length <= firstN + 1) continue
    days++
    first.push(...times.slice(0, firstN))
    rest.push(...times.slice(firstN))
  }
  if (days < 3 || rest.length < 15) return null

  const firstAvg = trimmedMean(first)!
  const restAvg = trimmedMean(rest)!
  return { firstN, first: firstAvg, rest: restAvg, delta: (firstAvg - restAvg) / restAvg }
}

// ===========================================================================
// Time spent
// ===========================================================================

export type TimeRange = 'today' | 'week' | 'month' | 'year'

/** How many calendar days each range covers, counting today. */
const RANGE_DAYS: Record<TimeRange, number> = {
  today: 1,
  week: 7,
  month: 30,
  year: 365,
}

export type TimeSpent = {
  range: TimeRange
  /** Raw time on the timer (penalties excluded, DNFs still count). */
  ms: number
  solves: number
  /** Mean raw time per solve, null when the range has no solves. */
  avgMs: number | null
  /** Distinct days with at least one solve inside the range. */
  activeDays: number
  /** Mean time per active day, null when there was no practice. */
  avgPerActiveDayMs: number | null
  /** Same amount of time spent on the preceding window of equal length. */
  previousMs: number
  /** Change against that window as a fraction, null when it was empty. */
  deltaShare: number | null
}

export function timeSpent(solves: Solve[], range: TimeRange, now = Date.now()): TimeSpent {
  const windowMs = RANGE_DAYS[range] * DAY_MS
  const start = startOfDay(now) - (RANGE_DAYS[range] - 1) * DAY_MS
  const previousStart = start - windowMs

  let ms = 0
  let count = 0
  let previousMs = 0
  const days = new Set<number>()

  for (const solve of solves) {
    if (solve.createdAt >= start) {
      ms += solve.ms
      count++
      days.add(startOfDay(solve.createdAt))
    } else if (solve.createdAt >= previousStart) {
      previousMs += solve.ms
    }
  }

  return {
    range,
    ms,
    solves: count,
    avgMs: count ? ms / count : null,
    activeDays: days.size,
    avgPerActiveDayMs: days.size ? ms / days.size : null,
    previousMs,
    deltaShare: previousMs > 0 ? (ms - previousMs) / previousMs : null,
  }
}

// ===========================================================================
// Solves per puzzle
// ===========================================================================

export type PuzzleCount = {
  puzzle: string
  count: number
  /** Fraction of the total solve count (0..1). */
  share: number
  /** Mean of the non-DNF times on this puzzle. */
  mean: number | null
  best: number | null
}

/** Solve counts grouped by puzzle, most solved first. */
export function solvesByPuzzle(solves: Solve[]): PuzzleCount[] {
  const groups = new Map<string, Solve[]>()
  for (const solve of solves) {
    const list = groups.get(solve.puzzleId)
    if (list) list.push(solve)
    else groups.set(solve.puzzleId, [solve])
  }

  const result: PuzzleCount[] = []
  for (const [puzzle, list] of groups) {
    const times = list.map(effectiveMs).filter(isFinite)
    result.push({
      puzzle,
      count: list.length,
      share: list.length / solves.length,
      mean: mean(times),
      best: minOf(times),
    })
  }

  // Most solved first; ties broken alphabetically so the order stays stable.
  return result.sort((a, b) => b.count - a.count || a.puzzle.localeCompare(b.puzzle))
}

// ===========================================================================
// Practice calendar (GitHub-style heatmap)
// ===========================================================================

/** `count` is -1 for days in the future (rendered as blanks). */
export type CalendarDay = { date: number, count: number }

/**
 * Solve counts per day for the trailing `weeks`, laid out in week-columns
 * (each column is a Sun..Sat run), oldest column first.
 */
export function practiceCalendar(solves: Solve[], weeks = 53, now = Date.now()): CalendarDay[][] {
  const counts = new Map<number, number>()
  for (const s of solves) {
    const key = startOfDay(s.createdAt)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }

  const end = startOfDay(now)
  const grid: CalendarDay[][] = []
  // Walk back to the Sunday that starts the earliest visible week. Dates are
  // built from calendar fields (not by adding DAY_MS) so DST shifts can't
  // knock a cell off local midnight.
  const first = new Date(end)
  first.setDate(first.getDate() - (weeks - 1) * 7 - first.getDay())
  for (let w = 0; w < weeks; w++) {
    const col: CalendarDay[] = []
    for (let d = 0; d < 7; d++) {
      const date = new Date(first.getFullYear(), first.getMonth(), first.getDate() + w * 7 + d).getTime()
      col.push({ date, count: date <= end ? counts.get(date) ?? 0 : -1 })
    }
    grid.push(col)
  }
  return grid
}

// ===========================================================================
// Personal best journey
// ===========================================================================

export type PBMilestone = {
  createdAt: number
  ms: number
  /** Improvement over the previous PB in ms (0 for the first). */
  delta: number
}

/** Chronological list of solves that set a new personal best. */
export function personalBestJourney(solves: Solve[]): PBMilestone[] {
  const out: PBMilestone[] = []
  let best = Infinity
  for (const p of finitePoints(solves)) {
    if (p.ms < best) {
      out.push({ createdAt: p.createdAt, ms: p.ms, delta: best === Infinity ? 0 : best - p.ms })
      best = p.ms
    }
  }
  return out
}

// ===========================================================================
// Insights
// ===========================================================================

export type Insight =
  | { kind: 'newPb', ms: number, delta: number, at: number }
  | { kind: 'ao5Record', ms: number }
  | { kind: 'nearAo5Record', current: number, best: number, gap: number }
  | { kind: 'trend', delta: number, size: number, recent: number, previous: number }
  | { kind: 'warmUp', delta: number, firstN: number, first: number, rest: number }
  | { kind: 'consistency', cv: number, level: ConsistencyLevel }
  | { kind: 'bestPeriod', period: DayPeriodKey, boost: number, avg: number }
  | { kind: 'bestWeekday', day: number, boost: number, avg: number }
  | { kind: 'penalties', rate: number, dnfRate: number }

/** Minimum solves before the dashboard starts drawing conclusions. */
export const INSIGHTS_MIN_SOLVES = 10

/**
 * Plain-language observations about the solves, most relevant first. Each
 * one is only emitted when the data backs it up with a meaningful margin.
 */
export function buildInsights(solves: Solve[], now = Date.now()): Insight[] {
  if (solves.length < INSIGHTS_MIN_SOLVES) return []
  const out: Insight[] = []

  // Records first: they're the most motivating news.
  const journey = personalBestJourney(solves)
  const lastPb = journey.at(-1)
  if (lastPb && lastPb.delta > 0 && now - lastPb.createdAt <= 7 * DAY_MS) {
    out.push({ kind: 'newPb', ms: lastPb.ms, delta: lastPb.delta, at: lastPb.createdAt })
  }

  const ao5 = averageStats(solves, [5])[0]!
  if (ao5.current !== null && isFinite(ao5.current) && ao5.best !== null) {
    if (ao5.current <= ao5.best) out.push({ kind: 'ao5Record', ms: ao5.current })
    else {
      const gap = (ao5.current - ao5.best) / ao5.best
      if (gap <= 0.03) out.push({ kind: 'nearAo5Record', current: ao5.current, best: ao5.best, gap })
    }
  }

  const trend = recentTrend(solves)
  if (trend) out.push({ kind: 'trend', ...trend })

  const warmUp = warmUpEffect(solves)
  if (warmUp && warmUp.delta >= 0.03) out.push({ kind: 'warmUp', ...warmUp })

  const summary = summarize(solves)
  if (summary.cv !== null && summary.finiteCount >= INSIGHTS_MIN_SOLVES) {
    out.push({ kind: 'consistency', cv: summary.cv, level: consistencyLevel(summary.cv) })
  }

  const rhythm = practiceRhythm(solves)
  const { period, weekday } = rhythm
  if (period.best?.avg && period.boost !== null && period.boost >= 0.03) {
    out.push({ kind: 'bestPeriod', period: period.best.key, boost: period.boost, avg: period.best.avg })
  }
  if (weekday.best?.avg && weekday.boost !== null && weekday.boost >= 0.03) {
    out.push({ kind: 'bestWeekday', day: weekday.best.key, boost: weekday.boost, avg: weekday.best.avg })
  }

  if (summary.penaltyRate >= 0.05) {
    out.push({ kind: 'penalties', rate: summary.penaltyRate, dnfRate: summary.dnfRate })
  }

  return out
}

// ===========================================================================
// Training (algorithm cases)
// ===========================================================================

export type CaseStat = {
  /** The training algorithm (case) id. */
  id: string
  count: number
  best: number | null
  /** Trimmed mean of the non-DNF times. */
  mean: number | null
  /** WCA ao5 / ao12 of the latest solves of the case. */
  ao5: number | null
  ao12: number | null
  firstAt: number
  lastAt: number
  /**
   * Change between the older and the newer half of the case's solves
   * (trimmed means): negative means faster. Null under 10 solves.
   */
  improvement: number | null
  dnfRate: number
}

/** Per-case statistics for training solves (solves without a case are ignored). */
export function caseStats(solves: Solve[]): CaseStat[] {
  const groups = new Map<string, Solve[]>()
  for (const solve of solves) {
    if (!solve.trainingAlgorithmId) continue
    const list = groups.get(solve.trainingAlgorithmId)
    if (list) list.push(solve)
    else groups.set(solve.trainingAlgorithmId, [solve])
  }

  const out: CaseStat[] = []
  for (const [id, list] of groups) {
    const asc = chronological(list)
    const newest = [...asc].reverse()
    const times = asc.map(effectiveMs).filter(isFinite)
    let improvement: number | null = null
    if (times.length >= 10) {
      const half = Math.floor(times.length / 2)
      const older = trimmedMean(times.slice(0, half))!
      const newer = trimmedMean(times.slice(-half))!
      improvement = (newer - older) / older
    }
    out.push({
      id,
      count: list.length,
      best: minOf(times),
      mean: trimmedMean(times),
      ao5: averageOf(newest, 5),
      ao12: averageOf(newest, 12),
      firstAt: asc[0]!.createdAt,
      lastAt: asc.at(-1)!.createdAt,
      improvement,
      dnfRate: list.filter((s) => s.penalty === 'dnf').length / list.length,
    })
  }
  return out
}

export type RelativePacePoint = {
  /** Monday of the week. */
  week: number
  /** Mean of (time / case mean - 1) for the week's solves: negative is faster than usual. */
  delta: number
  count: number
}

/**
 * Weekly pace relative to each case's own mean. Comparing every solve with
 * the usual time of *its* case keeps the curve honest when the mix of
 * trained cases changes from week to week.
 */
export function relativePace(solves: Solve[], cases: CaseStat[] = caseStats(solves)): RelativePacePoint[] {
  const caseMean = new Map(cases.filter((c) => c.mean && c.count >= 3).map((c) => [c.id, c.mean!]))
  const weeks = new Map<number, { sum: number, count: number }>()
  for (const solve of solves) {
    const mean = solve.trainingAlgorithmId ? caseMean.get(solve.trainingAlgorithmId) : undefined
    const ms = effectiveMs(solve)
    if (!mean || !isFinite(ms)) continue
    const key = startOfWeek(solve.createdAt)
    const bucket = weeks.get(key) ?? { sum: 0, count: 0 }
    // Clamp so one fumbled solve can't dominate a quiet week.
    bucket.sum += Math.min(1, Math.max(-0.5, ms / mean - 1))
    bucket.count++
    weeks.set(key, bucket)
  }
  return [...weeks.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([week, b]) => ({ week, delta: b.sum / b.count, count: b.count }))
}

export type TrainingInsight =
  | { kind: 'focusCases', ids: string[] }
  | { kind: 'mostImproved', id: string, improvement: number }
  | { kind: 'improvingShare', improving: number, total: number }
  | { kind: 'stale', ids: string[] }
  | { kind: 'lowPractice', ids: string[] }
  | { kind: 'penalties', rate: number }

/**
 * Observations about a puzzle's trained cases, most actionable first.
 * Names and "never practiced" counts need the training-set catalog, so the
 * page adds those itself.
 */
export function buildTrainingInsights(cases: CaseStat[], now = Date.now()): TrainingInsight[] {
  const out: TrainingInsight[] = []
  const measured = cases.filter((c) => c.mean !== null && c.count >= 3)

  if (measured.length >= 4) {
    const means = measured.map((c) => c.mean!).sort((a, b) => a - b)
    const median = percentile(means, 0.5)!
    const focus = measured
      .filter((c) => c.mean! > median * 1.15)
      .sort((a, b) => b.mean! - a.mean!)
      .slice(0, 3)
    if (focus.length) out.push({ kind: 'focusCases', ids: focus.map((c) => c.id) })
  }

  const withTrend = cases.filter((c) => c.improvement !== null)
  const best = withTrend.reduce<CaseStat | null>((a, c) => (!a || c.improvement! < a.improvement! ? c : a), null)
  if (best && best.improvement! <= -0.05) out.push({ kind: 'mostImproved', id: best.id, improvement: best.improvement! })
  if (withTrend.length >= 3) {
    const improving = withTrend.filter((c) => c.improvement! <= -0.02).length
    out.push({ kind: 'improvingShare', improving, total: withTrend.length })
  }

  const stale = cases
    .filter((c) => c.count >= 5 && now - c.lastAt > 14 * DAY_MS)
    .sort((a, b) => a.lastAt - b.lastAt)
  if (stale.length) out.push({ kind: 'stale', ids: stale.map((c) => c.id) })

  const low = cases.filter((c) => c.count < 5)
  if (low.length) out.push({ kind: 'lowPractice', ids: low.map((c) => c.id) })

  const total = cases.reduce((a, c) => a + c.count, 0)
  const dnfs = cases.reduce((a, c) => a + c.dnfRate * c.count, 0)
  if (total >= 20 && dnfs / total >= 0.05) out.push({ kind: 'penalties', rate: dnfs / total })

  return out
}
