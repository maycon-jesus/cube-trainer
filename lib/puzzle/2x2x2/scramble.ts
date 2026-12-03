import { generateBigCubeScramble } from "../nxnxn/scramble"

export { invertScramble } from "../nxnxn/scramble"

/** WCA-style 2x2x2 scramble: 11 moves, outer turns only on U, F, R. */
export function generateScramble(movesCount: number = 11): string {
  return generateBigCubeScramble({ movesCount, maxDepth: 1, maxDepthFaces: ['U', 'F', 'R'] })
}
