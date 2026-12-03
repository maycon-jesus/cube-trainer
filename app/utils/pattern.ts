const difficultyColors = {
    easy: 'success',
    medium: 'warning',
    hard: 'error',
} as const satisfies Record<PatternDifficulty, string>

/** Nuxt UI color for a pattern difficulty badge. */
export function patternDifficultyColor(difficulty: PatternDifficulty) {
    return difficultyColors[difficulty]
}
