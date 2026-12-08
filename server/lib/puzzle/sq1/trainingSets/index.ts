import type { TrainingSet } from "../../types/training"
import basicAlgorithms, { basicCategories } from "./basic"

export default [
    {
        name: 'puzzles.sq1.sets.basic.name',
        id: 'basic',
        description: 'puzzles.sq1.sets.basic.description',
        imageUrl: '/img/puzzles/sq1/training-sets/basic.png',
        categories: basicCategories,
        algorithms: basicAlgorithms,
    },
] as TrainingSet[]
