/** Reverses the move order and flips every turn direction. */
export function invertScramble(scramble: string): string {
  return scramble
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .reverse()
    .map((move) => (move.endsWith("'") ? move.slice(0, -1) : move + "'"))
    .join(' ')
}
