import { generateBigCubeScramble } from "../nxnxn/scramble"

export { invertScramble } from "../nxnxn/scramble"

/** WCA-style 4x4x4 scramble: 40 moves, wide turns `Rw` (only on U, F, R). */
export function generateScramble(movesCount: number = 40): string {
  return generateBigCubeScramble({ movesCount, maxDepth: 2, maxDepthFaces: ['U', 'F', 'R'] })
}
