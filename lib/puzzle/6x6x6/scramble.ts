import { generateBigCubeScramble } from "../nxnxn/scramble"

export { invertScramble } from "../nxnxn/scramble"

/** WCA-style 6x6x6 scramble: 80 moves, wide turns up to `3Rw` (only on U, F, R). */
export function generateScramble(movesCount: number = 80): string {
  return generateBigCubeScramble({ movesCount, maxDepth: 3, maxDepthFaces: ['U', 'F', 'R'] })
}
