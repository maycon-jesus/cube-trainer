import type { CubeEngine } from "./cube"
import { invertScramble as invertScrambleNxN } from "./nxnxn/scramble"
import { invertScramble as invertScrambleFto } from "./fto/invert"
import { invertScramble as invertScrambleMegaminx } from "./megaminx/invert"
import { invertScramble as invertScrambleSq1 } from "./sq1/invert"

import { generateScramble as generateScramble2x2 } from "./2x2x2/scramble"
import { generateScramble as generateScramble3x3 } from "./3x3x3/scramble"
import { generateScramble as generateScramble4x4 } from "./4x4x4/scramble"
import { generateScramble as generateScramble5x5 } from "./5x5x5/scramble"
import { generateScramble as generateScramble6x6 } from "./6x6x6/scramble"
import { generateScramble as generateScramble7x7 } from "./7x7x7/scramble"
import { generateScramble as generateScramblePyraminx } from "./pyraminx"
import { generateScramble as generateScrambleMegaminx } from "./megaminx"
import { generateScramble as generateScrambleSkewb } from "./skewb"
import { generateScramble as generateScrambleSq1 } from "./sq1"
import { generateScramble as generateScrambleFto } from "./fto"
import { newAlgorithmSetup as newAlgorithmSetup3x3 } from "./3x3x3/training/setup"

import { Engine as Engine2x2 } from "./2x2x2/engine"
import { Engine as Engine3x3 } from "./3x3x3/engine"
import { Engine as Engine4x4 } from "./4x4x4/engine"
import { Engine as Engine5x5 } from "./5x5x5/engine"
import { Engine as Engine6x6 } from "./6x6x6/engine"
import { Engine as Engine7x7 } from "./7x7x7/engine"
import { Engine as EnginePyraminx } from "./pyraminx/engine"
import { Engine as EngineMegaminx } from "./megaminx/engine"
import { Engine as EngineSkewb } from "./skewb/engine"
import { Engine as EngineSq1 } from "./sq1/engine"
import { Engine as EngineFto } from "./fto/engine"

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
        generateScramble: async (movesCount?: number) => generateScramble2x2(movesCount),
        invertScramble: invertScrambleNxN,
        generateAlgorithmSetup: async (s: string) => invertScrambleNxN(s),
        createEngine: async () => new Engine2x2(),
    },
    "3x3x3": {
        id: "3x3x3",
        generateScramble: async (movesCount?: number) => generateScramble3x3(movesCount),
        invertScramble: invertScrambleNxN,
        generateAlgorithmSetup: newAlgorithmSetup3x3,
        createEngine: async () => new Engine3x3(),
    },
    "4x4x4": {
        id: "4x4x4",
        generateScramble: async (movesCount?: number) => generateScramble4x4(movesCount),
        invertScramble: invertScrambleNxN,
        createEngine: async () => new Engine4x4(),
    },
    "5x5x5": {
        id: "5x5x5",
        generateScramble: async (movesCount?: number) => generateScramble5x5(movesCount),
        invertScramble: invertScrambleNxN,
        createEngine: async () => new Engine5x5(),
    },
    "6x6x6": {
        id: "6x6x6",
        generateScramble: async (movesCount?: number) => generateScramble6x6(movesCount),
        invertScramble: invertScrambleNxN,
        createEngine: async () => new Engine6x6(),
    },
    "7x7x7": {
        id: "7x7x7",
        generateScramble: async (movesCount?: number) => generateScramble7x7(movesCount),
        invertScramble: invertScrambleNxN,
        createEngine: async () => new Engine7x7(),
    },
    "pyraminx": {
        id: "pyraminx",
        generateScramble: async (movesCount?: number) => generateScramblePyraminx(movesCount),
        invertScramble: invertScrambleFto,
        createEngine: async () => new EnginePyraminx(),
    },
    "megaminx": {
        id: "megaminx",
        generateScramble: async (movesCount?: number) => generateScrambleMegaminx(movesCount),
        invertScramble: invertScrambleMegaminx,
        createEngine: async () => new EngineMegaminx(),
    },
    "skewb": {
        id: "skewb",
        generateScramble: async (movesCount?: number) => generateScrambleSkewb(movesCount),
        invertScramble: invertScrambleFto,
        createEngine: async () => new EngineSkewb(),
    },
    "sq1": {
        id: "sq1",
        generateScramble: async (movesCount?: number) => generateScrambleSq1(movesCount),
        invertScramble: invertScrambleSq1,
        generateAlgorithmSetup: async (s: string) => invertScrambleSq1(s),
        createEngine: async () => new EngineSq1(),
    },
    "mirror-3x3x3": {
        id: "mirror-3x3x3",
        generateScramble: async (movesCount?: number) => generateScramble3x3(movesCount),
        invertScramble: invertScrambleNxN,
    },
    "mirror-2x2x2": {
        id: "mirror-2x2x2",
        generateScramble: async (movesCount?: number) => generateScramble2x2(movesCount),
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
        generateScramble: async (movesCount?: number) => generateScrambleFto(movesCount),
        invertScramble: invertScrambleFto,
        createEngine: async () => new EngineFto(),
    },
    "other": {
        id: "other",
    }
}
