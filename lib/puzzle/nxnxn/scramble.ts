import { randomFromArr } from "../../utils/array"

type Face = 'U' | 'D' | 'F' | 'B' | 'L' | 'R'

const AXES: Face[][] = [
  ['U', 'D'],
  ['F', 'B'],
  ['L', 'R'],
]
const MODIFIERS = ['', '2', "'"]

export interface BigCubeScrambleOptions {
  movesCount: number
  /** Deepest wide turn allowed (1 = outer only, 2 = `Rw`, 3 = `3Rw`...). */
  maxDepth: number
  /**
   * Faces allowed to turn at `maxDepth`. On even cubes the deepest wide turn
   * of opposite faces only differ by a rotation (`3Dw` = `3Uw` + `y'`), so
   * only one face per axis should use it.
   */
  maxDepthFaces?: Face[]
}

function formatMove(face: Face, depth: number, modifier: string): string {
  if (depth === 1) return face + modifier
  if (depth === 2) return face + 'w' + modifier
  return `${depth}${face}w${modifier}`
}

/**
 * Random-move scramble for big cubes (WCA style). Consecutive moves on the
 * same axis commute, so a face/depth pair is never repeated within a run of
 * moves on the same axis.
 */
export function generateBigCubeScramble({ movesCount, maxDepth, maxDepthFaces }: BigCubeScrambleOptions): string {
  const moves: string[] = []
  let currentAxis = -1
  let usedInAxis = new Set<string>()

  while (moves.length < movesCount) {
    const [axis, nAxis] = randomFromArr(AXES)
    const [face] = randomFromArr(axis)
    const depth = 1 + Math.floor(Math.random() * maxDepth)

    if (depth === maxDepth && maxDepthFaces && !maxDepthFaces.includes(face)) {
      continue
    }

    const key = `${face}${depth}`
    if (nAxis === currentAxis) {
      if (usedInAxis.has(key)) continue
    } else {
      currentAxis = nAxis
      usedInAxis = new Set()
    }
    usedInAxis.add(key)

    const [modifier] = randomFromArr(MODIFIERS)
    moves.push(formatMove(face, depth, modifier))
  }

  return moves.join(' ')
}

export function invertScramble(scramble: string): string {
  return scramble
    .split(' ')
    .filter(Boolean)
    .reverse()
    .map((move) => {
      if (move.endsWith("'")) return move.slice(0, -1)
      if (move.endsWith('2')) return move
      return move + "'"
    })
    .join(' ')
}
