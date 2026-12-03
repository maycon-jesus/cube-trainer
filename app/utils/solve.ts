import type { Penalty, Solve } from "~/stores/db/solves"

/** Nuxt UI color for each penalty, shared by every penalty control. */
export const PENALTY_COLORS = {
  none: 'success',
  '+2': 'warning',
  dnf: 'error',
} as const satisfies Record<Penalty, string>

export function isDNF(solve: Solve): boolean {
  return solve.penalty === 'dnf'
}

export function isPlus2(solve: Solve): boolean {
  return solve.penalty === '+2'
}