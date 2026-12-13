import type { PatternDifficulty } from "~~/shared/types/pattern"

export type CubePattern = {
    name: string,
    id: string,
    description: string,
    difficulty: PatternDifficulty,
    imageUrl: string,
    algorithm: string,
}
