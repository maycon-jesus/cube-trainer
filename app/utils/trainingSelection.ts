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
 * - leitner: spaced repetition with Leitner boxes, rebuilt from the solves (no stored state):
 *   a case is due after a number of solves or of days, whichever comes first.
 * - smart: weight mixes speed, consistency, penalty rate, sample size and staleness.
 */
export type TrainingSelectionMode = typeof TRAINING_SELECTION_MODES[number]

/** Only the latest solves of a case count: old times stop reflecting the current skill. */
const RECENT_SOLVES = 12

/** Top weight in smart mode (also given to unseen cases). */
const SMART_MAX_WEIGHT = 12

/**
 * Leitner mode: each case sits in a box (1..LEITNER_BOXES); lower boxes are drawn more.
 * - A clean solve up to GOOD_RATIO x the case's median moves it up one box, one above
 *   SLOW_RATIO x moves it down two, in between keeps it; +2 moves it down one, DNF to box 1.
 * - A case is due again after BOX1_INTERVAL solves (x3 per box) or REVIEW_DAYS[box - 1]
 *   days, whichever comes first.
 * - A just-due box 1 case weighs BOX1_WEIGHT (halved per box).
 * - Unseen cases come in only while fewer than NEW_SLOTS cases are in box 1.
 */
export const LEITNER_BOXES = 5
const LEITNER_GOOD_RATIO = 1.15
const LEITNER_SLOW_RATIO = 1.4
const LEITNER_BOX1_INTERVAL = 4
const LEITNER_REVIEW_DAYS = [0.5, 1, 3, 7, 21] as const
const LEITNER_NEW_SLOTS = 5
const LEITNER_BOX1_WEIGHT = 2 ** (LEITNER_BOXES - 1)

const DAY_MS = 24 * 60 * 60 * 1000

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
  /** Mean effective time (+2 included) of the non-DNF recent solves; null when there is none. */
  meanMs: number | null
  /** Mean raw time (+2 not added) of the non-DNF recent solves; null when there is none. */
  rawMeanMs: number | null
  /** Coefficient of variation (std / mean) of the raw times of the non-DNF recent solves. */
  cv: number
  /** (DNF + 0.5 * +2) / count. */
  penaltyRate: number
  /** Solves done (any case) since this case was last seen; null when never seen. */
  solvesSinceSeen: number | null
  /** When the case was last solved (ms timestamp); null when never seen. */
  lastSeenAt: number | null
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
    const meanMs = mean(times)
    // Penalties are weighed apart (penaltyRate) in smart mode: the raw times keep
    // a +2 from also counting as slowness and inconsistency.
    const rawTimes = list.filter((s) => s.penalty !== 'dnf').map((s) => s.ms)
    const rawMeanMs = mean(rawTimes)
    let cv = 0
    if (rawMeanMs && rawTimes.length > 1) {
      const variance = rawTimes.reduce((acc, t) => acc + (t - rawMeanMs) ** 2, 0) / (rawTimes.length - 1)
      cv = Math.sqrt(variance) / rawMeanMs
    }
    const dnf = list.filter((s) => s.penalty === 'dnf').length
    const plus2 = list.filter((s) => s.penalty === '+2').length
    stats.set(id, {
      count: list.length,
      total: all.length,
      box: leitnerBox(all),
      meanMs,
      rawMeanMs,
      cv,
      penaltyRate: list.length ? (dnf + 0.5 * plus2) / list.length : 0,
      solvesSinceSeen: lastSeen.get(id) ?? null,
      lastSeenAt: all[0]?.createdAt ?? null,
    })
  }
  return stats
}

/**
 * Replays a case's solves (given newest first) from the oldest and returns its
 * Leitner box. Speed is judged against the median of the case's own recent raw
 * times, so it works for any case length:
 * - DNF: back to box 1 (the case wasn't known);
 * - +2: down one box (an execution slip, not a memory one);
 * - clean and above LEITNER_SLOW_RATIO x median: down two boxes;
 * - clean and up to LEITNER_GOOD_RATIO x median (or the first solve): up one box;
 * - clean in between: stays, so normal time noise doesn't undo the progress.
 */
export function leitnerBox(solvesNewestFirst: Solve[]): number {
  let box = 1
  /** Raw times (+2 not added: a penalty must not loosen the reference). */
  const times: number[] = []
  for (let i = solvesNewestFirst.length - 1; i >= 0; i--) {
    const solve = solvesNewestFirst[i]!
    if (solve.penalty === 'dnf') {
      box = 1
      continue
    }
    const reference = median(times.slice(-RECENT_SOLVES))
    if (solve.penalty === '+2') box -= 1
    else if (reference === null || solve.ms <= reference * LEITNER_GOOD_RATIO) box += 1
    else if (solve.ms > reference * LEITNER_SLOW_RATIO) box -= 2
    box = clamp(box, 1, LEITNER_BOXES)
    times.push(solve.ms)
  }
  return box
}

/**
 * Solves before a case of `box` is due again in a set of `caseCount` cases:
 * LEITNER_BOX1_INTERVAL x 3^(box-1) (4, 12, 36, 108, 324), but never more than
 * caseCount x 2^(box-2) (half a round of the set for box 1, a round for box 2,
 * two for box 3...), so small sets cycle through their cases quickly.
 */
export function leitnerInterval(box: number, caseCount: number): number {
  return Math.max(1, Math.min(LEITNER_BOX1_INTERVAL * 3 ** (box - 1), caseCount * 2 ** (box - 2)))
}

function mean(values: number[]): number | null {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null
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
 * Cases never solved get the top weight so every case gets times to compare with
 * (in Leitner they come in gradually instead). `now` is only read by Leitner.
 */
export function computeCaseWeights(
  cases: Case[],
  solves: Solve[],
  mode: TrainingSelectionMode,
  now: number = Date.now(),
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
    const unseen: string[] = []
    let inBox1 = 0
    for (const { id } of cases) {
      const s = stats.get(id)!
      if (s.solvesSinceSeen === null || s.lastSeenAt === null) {
        unseen.push(id)
        continue
      }
      if (s.box === 1) inBox1++
      // Due after its interval in solves or in days, whichever comes first:
      // a break makes cases due again even though no solve was done meanwhile.
      const bySolves = (s.solvesSinceSeen + 1) / leitnerInterval(s.box, cases.length)
      const byDays = Math.max(0, now - s.lastSeenAt) / (LEITNER_REVIEW_DAYS[s.box - 1]! * DAY_MS)
      const overdue = Math.max(bySolves, byDays)
      // Due cases win, lower boxes first (each box halves the weight) and more overdue
      // first (up to 4x); cases not due yet stay possible but rare.
      const base = LEITNER_BOX1_WEIGHT / 2 ** (s.box - 1)
      weights.set(id, overdue >= 1 ? base * Math.min(overdue, 4) : 0.05 * overdue)
    }
    // New cases share the weight of as many just-due box 1 cases as there are free
    // slots: they come in steadily, and stop while too many cases are being missed.
    const slots = Math.min(Math.max(LEITNER_NEW_SLOTS - inBox1, 0), unseen.length)
    for (const id of unseen) weights.set(id, (LEITNER_BOX1_WEIGHT * slots) / unseen.length)
    return weights
  }
  // Speed is relative to the typical case, so it works for any puzzle/time scale.
  // `slowest` has no penalty factor, so its times include the +2; `smart` weighs
  // penalties apart and uses the raw times.
  const meanOf = (s: CaseStats) => (mode === 'smart' ? s.rawMeanMs : s.meanMs)
  const reference = median([...stats.values()].map(meanOf).filter((m): m is number => m !== null))

  // A case with only DNFs counts as the slowest possible.
  const speedOf = (s: CaseStats, dnfOnly = 3) => {
    const m = meanOf(s)
    if (!reference) return 1
    if (m === null) return dnfOnly
    return clamp(m / reference, 0.4, 3)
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
    // DNFs and +2 already weigh through `penalties`: speed and consistency use raw times.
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

/** Modes where cases have different chances (the ones worth showing weights for). */
export function isWeightedMode(mode: TrainingSelectionMode): boolean {
  return mode !== 'random' && mode !== 'shuffle'
}

/**
 * Share (0..1) of each case in the weighted draw: its weight over the sum of
 * all weights (equal shares when every weight is 0). Also returns the raw weights.
 */
export function caseChances(
  cases: Case[],
  solves: Solve[],
  mode: TrainingSelectionMode,
): { weights: Map<string, number>, chances: Map<string, number> } {
  const weights = computeCaseWeights(cases, solves, mode)
  const total = cases.reduce((acc, c) => acc + (weights.get(c.id) ?? 0), 0)
  const chances = new Map(cases.map((c) => [c.id, total > 0 ? (weights.get(c.id) ?? 0) / total : 1 / cases.length]))
  return { weights, chances }
}
