function randomFromArr<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!
}

const FACES = ['U', 'F', 'R', 'L', 'B', 'BR', 'BL', 'D']

/** Faces whose turns commute (they never share a sticker). */
const OPPOSITE: Record<string, string> = {
  U: 'D', D: 'U', F: 'B', B: 'F', R: 'BL', BL: 'R', L: 'BR', BR: 'L',
}

/**
 * Random-move FTO scramble: 120° face turns (clockwise with no suffix,
 * counterclockwise with `'`), never turning the same face twice in a row nor
 * going back to a face after only turning its (commuting) opposite.
 */
export function generateScramble(movesCount: number = 30): string {
  const modifiers = ['', "'"]
  const moves: string[] = []
  let last = ''
  let beforeLast = ''

  while (moves.length < movesCount) {
    const face = randomFromArr(FACES)
    if (face === last || (face === beforeLast && OPPOSITE[face] === last)) {
      continue
    }

    moves.push(face + randomFromArr(modifiers))
    beforeLast = last
    last = face
  }

  return moves.join(' ')
}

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
