import { generateBigCubeScramble } from "../nxnxn/scramble"

export { invertScramble } from "../nxnxn/scramble"

/** WCA-style 5x5x5 scramble: 60 moves, wide turns `Rw` on every face. */
export function generateScramble(movesCount: number = 60): string {
  return generateBigCubeScramble({ movesCount, maxDepth: 2 })
}
