import { randomFromArr } from "../../utils/array"
import { generateBigCubeScramble } from "../nxnxn/scramble"

export { invertScramble } from "../nxnxn/scramble"

/** WCA-style 3x3x3 random-move scramble: 20 outer turns. */
export function generateScramble(movesCount: number = 20): string {
  return generateBigCubeScramble({ movesCount, maxDepth: 1 })
}

export function randomAUFScramble(scramble: string): string {
  const AUFs: (string | null)[] = ["U", "U'", "U2", null]
  const [auf] = randomFromArr(AUFs)
  return auf ? auf + ' ' + scramble : scramble
}
