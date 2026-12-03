import { generateBigCubeScramble } from "../nxnxn/scramble"

export { invertScramble } from "../nxnxn/scramble"

/** WCA-style 7x7x7 scramble: 100 moves, wide turns up to `3Rw` on every face. */
export function generateScramble(movesCount: number = 100): string {
  return generateBigCubeScramble({ movesCount, maxDepth: 3 })
}
