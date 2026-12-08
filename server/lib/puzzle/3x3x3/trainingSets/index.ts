import type { TrainingSet } from "../../types/training"
import pllAlgorithms from "./pll"
import ollAlgorithms from "./oll"
import f2lAlgorithms from "./f2l"
import basicAlgorithms, { basicCategories } from "./basic"

export default [
    {
        name: 'puzzles.3x3x3.sets.basic.name',
        id: 'basic',
        description: 'puzzles.3x3x3.sets.basic.description',
        imageUrl: '/img/puzzles/3x3x3/training-sets/basic.png',
        categories: basicCategories,
        algorithms: basicAlgorithms,
    },
    {
        name: 'training.3x3x3.pll.name',
        id: 'pll',
        description: 'training.3x3x3.pll.description',
        imageUrl: '/img/training/3x3x3/pll.png',
        categories: [],
        algorithms: pllAlgorithms,
    },
    {
        name: 'training.3x3x3.oll.name',
        id: 'oll',
        description: 'training.3x3x3.oll.description',
        imageUrl: '/img/training/3x3x3/oll.png',
        categories: [],
        algorithms: ollAlgorithms,
    },
    {
        name: 'puzzles.3x3x3.sets.f2l.name',
        id: 'f2l',
        description: 'puzzles.3x3x3.sets.f2l.description',
        imageUrl: '/img/puzzles/3x3x3/training-sets/f2l.png',
        categories: [],
        algorithms: f2lAlgorithms,
    },
] as TrainingSet[]