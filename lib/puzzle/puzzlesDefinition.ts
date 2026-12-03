import { generateScramble as generateScrambleMegaminx } from "./megaminx"
import { generateScramble as generateScramblePyraminx } from "./pyraminx"
import { generateScramble as generateScrambleSkewb } from "./skewb"
import { generateScramble as generateScrambleSq1 } from "./sq1"
import { generateScramble as generateScrambleFto, invertScramble as invertScrambleFto } from "./fto"
import type { CubeEngine } from "./cube"
import { generateScramble as generateScramble333, invertScramble as invertScramble333 } from "./3x3x3/scramble"
import { generateScramble as generateScramble222, invertScramble as invertScramble222 } from "./2x2x2/scramble"
import { generateScramble as generateScramble555, invertScramble as invertScramble555 } from "./5x5x5/scramble"
import { generateScramble as generateScramble444, invertScramble as invertScramble444 } from "./4x4x4/scramble"
import { generateScramble as generateScramble666, invertScramble as invertScramble666 } from "./6x6x6/scramble"
import { generateScramble as generateScramble777, invertScramble as invertScramble777 } from "./7x7x7/scramble"
import { newAlgorithmSetup } from "./3x3x3/training/setup"

export type PuzzleDefinition = {
    id: string,
    createEngine?: () => Promise<CubeEngine>
    generateScramble?: (movesCount?: number) => string,
    generateAlgorithmSetup?: (scramble: string) => Promise<string>
    invertScramble?: (scramble: string) => string
}

export const puzzlesDefinition: Record<string, PuzzleDefinition> = {
    "2x2x2": {
        id: "2x2x2",
        generateScramble: generateScramble222,
        invertScramble: invertScramble222,
        generateAlgorithmSetup: (s: string) => Promise.resolve(invertScramble222(s)),
        createEngine: async () => new (await import("./2x2x2/engine")).Engine(),
    },
    "3x3x3": {
        id: "3x3x3",
        generateScramble: generateScramble333,
        invertScramble: invertScramble333,
        generateAlgorithmSetup: newAlgorithmSetup,
        createEngine: async () => new (await import("./3x3x3/engine")).Engine()
    },
    "4x4x4": {
        id: "4x4x4",
        generateScramble: generateScramble444,
        invertScramble: invertScramble444,
        createEngine: async () => new (await import("./4x4x4/engine")).Engine(),
    },
    "5x5x5": {
        id: "5x5x5",
        generateScramble: generateScramble555,
        invertScramble: invertScramble555,
        createEngine: async () => new (await import("./5x5x5/engine")).Engine(),
    },
    "6x6x6": {
        id: "6x6x6",
        generateScramble: generateScramble666,
        invertScramble: invertScramble666,
        createEngine: async () => new (await import("./6x6x6/engine")).Engine(),
    },
    "7x7x7": {
        id: "7x7x7",
        generateScramble: generateScramble777,
        invertScramble: invertScramble777,
        createEngine: async () => new (await import("./7x7x7/engine")).Engine(),
    },
    "pyraminx": {
        id: "pyraminx",
        generateScramble: generateScramblePyraminx,
        createEngine: async () => new (await import("./pyraminx/engine")).Engine(),
    },
    "megaminx": {
        id: "megaminx",
        generateScramble: generateScrambleMegaminx,
        createEngine: async () => new (await import("./megaminx/engine")).Engine(),
    },
    "skewb": {
        id: "skewb",
        generateScramble: generateScrambleSkewb,
        createEngine: async () => new (await import("./skewb/engine")).Engine(),
    },
    "sq1": {
        id: "sq1",
        generateScramble: generateScrambleSq1,
        createEngine: async () => new (await import("./sq1/engine")).Engine(),
    },
    "mirror-3x3x3": {
        id: "mirror-3x3x3",
        generateScramble: generateScramble333,
        invertScramble: invertScramble333,
    },
    "mirror-2x2x2": {
        id: "mirror-2x2x2",
        generateScramble: generateScramble222,
        invertScramble: invertScramble222,
    },
    "gear-2x2x2": {
        id: "gear-2x2x2",
    },
    "gear-3x3x3": {
        id: "gear-3x3x3",
    },
    "fto": {
        id: "fto",
        generateScramble: generateScrambleFto,
        invertScramble: invertScrambleFto,
        createEngine: async () => new (await import("./fto/engine")).Engine(),
    },
    "other": {
        id: "other",
    }
}