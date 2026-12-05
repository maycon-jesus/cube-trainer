import type { CubeEngine } from "./cube"
import { invertScramble as invertScrambleNxN } from "./nxnxn/scramble"
import { invertScramble as invertScrambleFto } from "./fto/invert"
import { invertScramble as invertScrambleMegaminx } from "./megaminx/invert"
import { invertScramble as invertScrambleSq1 } from "./sq1/invert"

export type PuzzleDefinition = {
    id: string,
    createEngine?: () => Promise<CubeEngine>
    generateScramble?: (movesCount?: number) => Promise<string>,
    generateAlgorithmSetup?: (scramble: string) => Promise<string>
    invertScramble?: (scramble: string) => string
}

export const puzzlesDefinition: Record<string, PuzzleDefinition> = {
    "2x2x2": {
        id: "2x2x2",
        generateScramble: async (movesCount?: number) => (await import("./2x2x2/scramble")).generateScramble(movesCount),
        invertScramble: invertScrambleNxN,
        generateAlgorithmSetup: (s: string) => Promise.resolve(invertScrambleNxN(s)),
        createEngine: async () => new (await import("./2x2x2/engine")).Engine(),
    },
    "3x3x3": {
        id: "3x3x3",
        generateScramble: async (movesCount?: number) => (await import("./3x3x3/scramble")).generateScramble(movesCount),
        invertScramble: invertScrambleNxN,
        generateAlgorithmSetup: async (s: string) => (await import("./3x3x3/training/setup")).newAlgorithmSetup(s),
        createEngine: async () => new (await import("./3x3x3/engine")).Engine()
    },
    "4x4x4": {
        id: "4x4x4",
        generateScramble: async (movesCount?: number) => (await import("./4x4x4/scramble")).generateScramble(movesCount),
        invertScramble: invertScrambleNxN,
        createEngine: async () => new (await import("./4x4x4/engine")).Engine(),
    },
    "5x5x5": {
        id: "5x5x5",
        generateScramble: async (movesCount?: number) => (await import("./5x5x5/scramble")).generateScramble(movesCount),
        invertScramble: invertScrambleNxN,
        createEngine: async () => new (await import("./5x5x5/engine")).Engine(),
    },
    "6x6x6": {
        id: "6x6x6",
        generateScramble: async (movesCount?: number) => (await import("./6x6x6/scramble")).generateScramble(movesCount),
        invertScramble: invertScrambleNxN,
        createEngine: async () => new (await import("./6x6x6/engine")).Engine(),
    },
    "7x7x7": {
        id: "7x7x7",
        generateScramble: async (movesCount?: number) => (await import("./7x7x7/scramble")).generateScramble(movesCount),
        invertScramble: invertScrambleNxN,
        createEngine: async () => new (await import("./7x7x7/engine")).Engine(),
    },
    "pyraminx": {
        id: "pyraminx",
        generateScramble: async (movesCount?: number) => (await import("./pyraminx")).generateScramble(movesCount),
        invertScramble: invertScrambleFto,
        createEngine: async () => new (await import("./pyraminx/engine")).Engine(),
    },
    "megaminx": {
        id: "megaminx",
        generateScramble: async (movesCount?: number) => (await import("./megaminx")).generateScramble(movesCount),
        invertScramble: invertScrambleMegaminx,
        createEngine: async () => new (await import("./megaminx/engine")).Engine(),
    },
    "skewb": {
        id: "skewb",
        generateScramble: async (movesCount?: number) => (await import("./skewb")).generateScramble(movesCount),
        invertScramble: invertScrambleFto,
        createEngine: async () => new (await import("./skewb/engine")).Engine(),
    },
    "sq1": {
        id: "sq1",
        generateScramble: async (movesCount?: number) => (await import("./sq1")).generateScramble(movesCount),
        invertScramble: invertScrambleSq1,
        createEngine: async () => new (await import("./sq1/engine")).Engine(),
    },
    "mirror-3x3x3": {
        id: "mirror-3x3x3",
        generateScramble: async (movesCount?: number) => (await import("./3x3x3/scramble")).generateScramble(movesCount),
        invertScramble: invertScrambleNxN,
    },
    "mirror-2x2x2": {
        id: "mirror-2x2x2",
        generateScramble: async (movesCount?: number) => (await import("./2x2x2/scramble")).generateScramble(movesCount),
        invertScramble: invertScrambleNxN,
    },
    "gear-2x2x2": {
        id: "gear-2x2x2",
    },
    "gear-3x3x3": {
        id: "gear-3x3x3",
    },
    "fto": {
        id: "fto",
        generateScramble: async (movesCount?: number) => (await import("./fto")).generateScramble(movesCount),
        invertScramble: invertScrambleFto,
        createEngine: async () => new (await import("./fto/engine")).Engine(),
    },
    "other": {
        id: "other",
    }
}