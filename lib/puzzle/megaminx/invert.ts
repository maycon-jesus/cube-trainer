function invertMove(move: string): string {
  if (move.endsWith('++')) return move.slice(0, -2) + '--'
  if (move.endsWith('--')) return move.slice(0, -2) + '++'
  // Megaminx turns have order 5, so `X2` is undone by `X2'` (not by itself).
  if (move.endsWith("'")) return move.slice(0, -1)
  return move + "'"
}

/**
 * Reverses the scramble and inverts every move, keeping the line layout
 * (lines are reversed too, so the result reads top to bottom).
 */
export function invertScramble(scramble: string): string {
  return scramble
    .split('\n')
    .map((line) => line.trim().split(/\s+/).filter(Boolean))
    .filter((moves) => moves.length > 0)
    .reverse()
    .map((moves) => moves.reverse().map(invertMove).join(' '))
    .join('\n')
}
