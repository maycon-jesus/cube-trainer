/**
 * Square-1 scrambles are a sequence of `(x,y)/` steps: the top layer turns
 * `x` 30° units clockwise (seen from the top), the bottom layer turns `y`
 * units clockwise (seen from the bottom) and then `/` flips the right half.
 *
 * A slice is only physically possible when neither layer has a corner
 * (which spans two 30° slots) crossing the slice line, so the layers are
 * simulated to pick only legal turns.
 *
 * Each layer is an array of 12 slots (indexed clockwise as seen from the
 * top, slot `i` starting `i * 30°` after the slice line) holding a piece id;
 * corners occupy two consecutive slots with the same id.
 */

type Layer = number[]

function randomInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1))
}

function solvedState(): { top: Layer, bottom: Layer } {
  // edge, corner, corner, edge, corner, corner, ...
  const top: Layer = []
  const bottom: Layer = []
  let id = 0
  for (let i = 0; i < 4; i++) {
    top.push(id++)
    top.push(id, id)
    id++
  }
  // The bottom is the top flipped by a slice: corner, corner, edge, ...
  for (let i = 0; i < 4; i++) {
    bottom.push(id, id)
    id++
    bottom.push(id++)
  }
  return { top, bottom }
}

function rotate(layer: Layer, amount: number): Layer {
  const n = layer.length
  return layer.map((_, i) => layer[(((i - amount) % n) + n) % n]!)
}

function canSlice(layer: Layer): boolean {
  return layer[11] !== layer[0] && layer[5] !== layer[6]
}

function slice(top: Layer, bottom: Layer): void {
  // The right half (slots 0..5) rotates 180°: top slot i <-> bottom slot 5 - i
  for (let i = 0; i < 6; i++) {
    const tmp = top[i]!
    top[i] = bottom[5 - i]!
    bottom[5 - i] = tmp
  }
}

export function generateScramble(movesCount: number = 12): string {
  let { top, bottom } = solvedState()
  const moves: string[] = []

  while (moves.length < movesCount) {
    const x = randomInt(-5, 6)
    const y = randomInt(-5, 6)
    if (x === 0 && y === 0) {
      continue
    }

    // Top turns clockwise seen from the top; bottom turns clockwise seen
    // from the bottom, which is counterclockwise in our top-down indexing.
    const newTop = rotate(top, x)
    const newBottom = rotate(bottom, -y)
    if (!canSlice(newTop) || !canSlice(newBottom)) {
      continue
    }

    top = newTop
    bottom = newBottom
    slice(top, bottom)
    moves.push(`(${x},${y})/`)
  }

  return moves.join(' ')
}
