import { Engine } from './engine'

/**
 * Square-1 scrambles are a sequence of `(x,y)/` steps: the top layer turns
 * `x` 30° units clockwise (seen from the top), the bottom layer turns `y`
 * units clockwise (seen from the bottom) and then `/` flips the right half.
 *
 * A slice is only physically possible when neither layer has a corner
 * crossing the slice line, so the puzzle is simulated with the {@link Engine}
 * to pick only legal turns.
 */

function randomInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1))
}

export function generateScramble(movesCount: number = 12): string {
  const engine = new Engine()
  const moves: string[] = []

  while (moves.length < movesCount) {
    const x = randomInt(-5, 6)
    const y = randomInt(-5, 6)
    if ((x === 0 && y === 0) || !engine.canTurnAndSlice(x, y)) {
      continue
    }

    const move = `(${x},${y})/`
    engine.applyMove(move)
    moves.push(move)
  }

  return moves.join(' ')
}
