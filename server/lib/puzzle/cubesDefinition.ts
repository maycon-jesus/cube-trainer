import cube333 from "./3x3x3/definition"
import cube222 from "./2x2x2/definition"
import sq1 from "./sq1/definition"
import { CubePattern } from "./types/pattern"
import { TrainingSet } from "./types/training"

export type PuzzleDefinition = {
    id: string,
    name: string,
    imageUrl: string
    isWcaOfficial: boolean
    patterns: CubePattern[],
    trainingSets: TrainingSet[],
}

export const cubesDefinition: Record<string, PuzzleDefinition> = {
    "2x2x2": cube222,
    "3x3x3": cube333,
    "4x4x4": {
        id: "4x4x4",
        imageUrl: '',
        name: 'name.4x4x4',
        isWcaOfficial: true,
        patterns: [],
        trainingSets: []
    },
    "5x5x5": {
        id: "5x5x5",
        imageUrl: '',
        name: 'name.5x5x5',
        isWcaOfficial: true,
        patterns: [],
        trainingSets: []
    },
    "6x6x6": {
        id: "6x6x6",
        imageUrl: '',
        name: 'name.6x6x6',
        isWcaOfficial: true,
        patterns: [],
        trainingSets: []
    },
    "7x7x7": {
        id: "7x7x7",
        imageUrl: '',
        name: 'name.7x7x7',
        isWcaOfficial: true,
        patterns: [],
        trainingSets: []
    },
    "pyraminx": {
        id: "pyraminx",
        imageUrl: '',
        name: 'name.pyraminx',
        isWcaOfficial: true,
        patterns: [],
        trainingSets: []
    },
    "megaminx": {
        id: "megaminx",
        imageUrl: '',
        name: 'name.megaminx',
        isWcaOfficial: true,
        patterns: [],
        trainingSets: []
    },
    "skewb": {
        id: "skewb",
        imageUrl: '',
        name: 'name.skewb',
        isWcaOfficial: true,
        patterns: [],
        trainingSets: []
    },
    "sq1": sq1,
    "mirror-3x3x3": {
        id: "mirror-3x3x3",
        imageUrl: '',
        name: 'name.mirror-3x3x3',
        isWcaOfficial: false,
        patterns: [],
        trainingSets: []
    },
    "mirror-2x2x2": {
        id: "mirror-2x2x2",
        imageUrl: '',
        name: 'name.mirror-2x2x2',
        isWcaOfficial: false,
        patterns: [],
        trainingSets: []
    },
    "gear-2x2x2": {
        id: "gear-2x2x2",
        imageUrl: '',
        name: 'name.gear-2x2x2',
        isWcaOfficial: false,
        patterns: [],
        trainingSets: []
    },
    "gear-3x3x3": {
        id: "gear-3x3x3",
        imageUrl: '',
        name: 'name.gear-3x3x3',
        isWcaOfficial: false,
        patterns: [],
        trainingSets: []
    },
    "fto": {
        id: "fto",
        imageUrl: '',
        name: 'name.fto',
        isWcaOfficial: true,
        patterns: [],
        trainingSets: []
    }
}