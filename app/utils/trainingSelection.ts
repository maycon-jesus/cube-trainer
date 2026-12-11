// How the training timer picks the next case from the loaded training set.
// Pure functions over the cases and their solves; the page keeps the state.

import type { Solve } from '~/stores/db/solves'
import { effectiveMs } from '~/utils/stats'

export const TRAINING_SELECTION_MODES = ['random', 'shuffle', 'leastPracticed', 'slowest', 'leitner', 'smart'] as const
/**
 * - random: every case has the same chance, repeats allowed.
 * - shuffle: goes through every case once (random order) before repeating.
 * - leastPracticed: cases with fewer solves come up more, evening out the counts.
 * - slowest: weight grows with the case's average time.
 * - leitner: spaced repetition with Leitner boxes, rebuilt from the solves (no stored state).
 * - smart: weight mixes speed, consistency, penalty rate, sample size and staleness.
 */
export type TrainingSelectionMode = typeof TRAINING_SELECTION_MODES[number]

/** Only the latest solves of a case count: old times stop reflecting the current skill. */
const RECENT_SOLVES = 12

/** Top weight in smart mode (also given to unseen cases). */
const SMART_MAX_WEIGHT = 12

/** Leitner: number of boxes. A case climbs one box per good solve and drops to box 1 on a bad one. */
export const LEITNER_BOXES = 5
/** Leitner: a solve is good when it has no penalty and is at most this much slower than the case's median. */
const LEITNER_GOOD_RATIO = 1.15

type Case = { id: string }

/** State kept between picks (by the page) for modes that need it. */
export type TrainingSelectionState = {
  /** shuffle: case ids still to be drawn in the current round. */
  queue: string[]
}

export function createTrainingSelectionState(): TrainingSelectionState {
  return { queue: [] }
}

type CaseStats = {
  /** Solves of the case in the recent window. */
  count: number
  /** All solves of the case in the given list. */
  total: number
  /** Leitner box (1..LEITNER_BOXES) the solve history puts the case in. */
  box: number
  /** Mean effective time of the non-DNF recent solves; null when there is none. */
  meanMs: number | null
  /** Coefficient of variation (std / mean) of the non-DNF recent solves. */
  cv: number
  /** (DNF + 0.5 * +2) / count. */
  penaltyRate: number
  /** Solves done (any case) since this case was last seen; null when never seen. */
  solvesSinceSeen: number | null
}

/** `solves` must be newest first (as the timer page keeps them). */
function collectStats(cases: Case[], solves: Solve[]): Map<string, CaseStats> {
  const ids = new Set(cases.map((c) => c.id))
  /** Every solve per case, newest first. */
  const byCase = new Map<string, Solve[]>()
  const lastSeen = new Map<string, number>()

  solves.forEach((solve, index) => {
    const id = solve.trainingAlgorithmId
    if (!id || !ids.has(id)) return
    if (!lastSeen.has(id)) lastSeen.set(id, index)
    const list = byCase.get(id) ?? []
    list.push(solve)
    byCase.set(id, list)
  })

  const stats = new Map<string, CaseStats>()
  for (const { id } of cases) {
    const all = byCase.get(id) ?? []
    const list = all.slice(0, RECENT_SOLVES)
    const times = list.map(effectiveMs).filter(Number.isFinite)
    const meanMs = times.length ? times.reduce((a, b) => a + b, 0) / times.length : null
    let cv = 0
    if (meanMs && times.length > 1) {
      const variance = times.reduce((acc, t) => acc + (t - meanMs) ** 2, 0) / (times.length - 1)
      cv = Math.sqrt(variance) / meanMs
    }
    const dnf = list.filter((s) => s.penalty === 'dnf').length
    const plus2 = list.filter((s) => s.penalty === '+2').length
    stats.set(id, {
      count: list.length,
      total: all.length,
      box: leitnerBox(all),
      meanMs,
      cv,
      penaltyRate: list.length ? (dnf + 0.5 * plus2) / list.length : 0,
      solvesSinceSeen: lastSeen.get(id) ?? null,
    })
  }
  return stats
}

/**
 * Replays a case's solves (given newest first) from the oldest: a good solve
 * moves the case up one box, a bad one sends it back to box 1. "Good" is
 * relative to the case's own recent times, so it works for any case length.
 */
export function leitnerBox(solvesNewestFirst: Solve[]): number {
  let box = 1
  const times: number[] = []
  for (let i = solvesNewestFirst.length - 1; i >= 0; i--) {
    const solve = solvesNewestFirst[i]!
    const ms = effectiveMs(solve)
    const reference = median(times.slice(-RECENT_SOLVES))
    const good = solve.penalty === 'none' && (reference === null || ms <= reference * LEITNER_GOOD_RATIO)
    box = good ? Math.min(box + 1, LEITNER_BOXES) : 1
    if (Number.isFinite(ms)) times.push(ms)
  }
  return box
}

function median(values: number[]): number | null {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/**
 * Relative weight of each case for the weighted modes (higher = drawn more often).
 * Cases never solved get the top weight so every case gets times to compare with.
 */
export function computeCaseWeights(
  cases: Case[],
  solves: Solve[],
  mode: TrainingSelectionMode,
): Map<string, number> {
  const weights = new Map<string, number>()
  if (mode === 'random' || mode === 'shuffle') {
    for (const { id } of cases) weights.set(id, 1)
    return weights
  }

  const stats = collectStats(cases, solves)

  if (mode === 'leastPracticed') {
    // Squared so the gap closes fast: 0 solves -> 1, 1 -> 0.25, 3 -> 0.06...
    for (const { id } of cases) weights.set(id, 1 / (stats.get(id)!.total + 1) ** 2)
    return weights
  }

  if (mode === 'leitner') {
    // Box b is due every n * 2^(b-2) solves (n = number of cases):
    // box 1 twice per "round" of the set, box 2 once, box 3 every 2 rounds...
    for (const { id } of cases) {
      const s = stats.get(id)!
      if (s.solvesSinceSeen === null) {
        // Never seen: due now, as box 1 (new cards come in through box 1).
        weights.set(id, 2 ** (LEITNER_BOXES - 1) * 4)
        continue
      }
      const interval = Math.max(1, cases.length * 2 ** (s.box - 2))
      const overdue = (s.solvesSinceSeen + 1) / interval
      // Due cases win, lower boxes first; cases not due yet stay possible but rare.
      weights.set(id, overdue >= 1 ? 2 ** (LEITNER_BOXES - s.box) * Math.min(overdue, 4) : 0.05 * overdue)
    }
    return weights
  }
  // Speed is relative to the typical case, so it works for any puzzle/time scale.
  const reference = median([...stats.values()].map((s) => s.meanMs).filter((m): m is number => m !== null))

  // A case with only DNFs counts as the slowest possible.
  const speedOf = (s: CaseStats, dnfOnly = 3) => {
    if (!reference) return 1
    if (s.meanMs === null) return dnfOnly
    return clamp(s.meanMs / reference, 0.4, 3)
  }

  if (mode === 'slowest') {
    for (const { id } of cases) {
      const s = stats.get(id)!
      // Squared to make slower cases stand out; unseen cases get the max.
      weights.set(id, s.count === 0 ? 9 : speedOf(s) ** 2)
    }
    return weights
  }

  // smart
  for (const { id } of cases) {
    const s = stats.get(id)!
    if (s.count === 0) {
      weights.set(id, SMART_MAX_WEIGHT)
      continue
    }
    // DNFs already weigh through `penalties`: don't count them twice as slowness.
    const speed = speedOf(s, 2) ** 1.5
    const consistency = 1 + clamp(s.cv, 0, 1) * 1.5
    const penalties = 1 + s.penaltyRate * 3
    // Few samples = uncertain stats: keep drawing the case until it has a few times.
    const confidence = 1 + 1.5 / Math.sqrt(s.count)
    // Cases not seen for a while come back gradually (spaced repetition-like).
    const gap = s.solvesSinceSeen ?? 0
    const staleness = 1 + clamp(gap / Math.max(cases.length, 1), 0, 2) * 0.5
    // Capped so a single problem case doesn't take over the session.
    weights.set(id, Math.min(speed * consistency * penalties * confidence * staleness, SMART_MAX_WEIGHT))
  }
  return weights
}

function weightedPick<T extends Case>(cases: T[], weights: Map<string, number>, random: () => number): T | undefined {
  const total = cases.reduce((acc, c) => acc + (weights.get(c.id) ?? 0), 0)
  if (total <= 0) return cases[Math.floor(random() * cases.length)]
  let roll = random() * total
  for (const c of cases) {
    roll -= weights.get(c.id) ?? 0
    if (roll < 0) return c
  }
  return cases[cases.length - 1]
}

function shuffled<T>(items: T[], random: () => number): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j]!, copy[i]!]
  }
  return copy
}

/**
 * Picks the next case. `solves` are the training solves, newest first.
 * `state` is mutated (shuffle queue). The weighted modes never repeat the
 * previous case right away when there is another one to choose.
 */
export function pickTrainingCase<T extends Case>(
  cases: T[],
  solves: Solve[],
  mode: TrainingSelectionMode,
  state: TrainingSelectionState,
  previousId?: string,
  random: () => number = Math.random,
): T | undefined {
  if (cases.length === 0) return undefined
  if (cases.length === 1) return cases[0]

  if (mode === 'random') return cases[Math.floor(random() * cases.length)]

  if (mode === 'shuffle') {
    const byId = new Map(cases.map((c) => [c.id, c]))
    state.queue = state.queue.filter((id) => byId.has(id))
    if (state.queue.length === 0) {
      state.queue = shuffled(cases.map((c) => c.id), random)
      // New round: don't start with the case that ended the last one.
      if (state.queue[0] === previousId) state.queue.push(state.queue.shift()!)
    }
    return byId.get(state.queue.shift()!)
  }

  const weights = computeCaseWeights(cases, solves, mode)
  const candidates = cases.filter((c) => c.id !== previousId)
  return weightedPick(candidates.length ? candidates : cases, weights, random)
}
