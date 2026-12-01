function randomFromArr<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!
}

/**
 * Skewb scrambles use the WCA notation axes R, U, L and B (each a 120° turn
 * around one corner — clockwise with no suffix, counterclockwise with `'`),
 * never repeating the same axis twice in a row.
 */
export function generateScramble(movesCount: number = 9): string {
  const axes = ['R', 'U', 'L', 'B']
  const modifiers = ['', "'"]

  const moves: string[] = []
  let lastAxis = ''

  while (moves.length < movesCount) {
    const axis = randomFromArr(axes)
    if (axis === lastAxis) {
      continue
    }

    moves.push(axis + randomFromArr(modifiers))
    lastAxis = axis
  }

  return moves.join(' ')
}
