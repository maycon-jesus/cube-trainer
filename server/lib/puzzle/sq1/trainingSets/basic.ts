import { TrainingSetAlgorithm, TrainingSetCategory } from "../../types/training"

export const basicCategories: TrainingSetCategory[] = [
    "cube-shape",
    "corner-orientation",
    "edge-orientation",
    "corner-permutation",
    "edge-permutation",
    "parity",
].map((id) => ({ id, name: `puzzles.sq1.sets.basic.categories.${id}` }))

function createAlgorithm(name: string, solves: string[]): TrainingSetAlgorithm {
    return {
        name: `puzzles.sq1.sets.basic.cases.${name}`,
        id: `sq1-basic-${name}`,
        imageUrl: `/img/puzzles/sq1/training-sets/basic/${name}.svg`,
        // "cube-shape-1" -> "cube-shape"; "parity" -> "parity"
        categoryId: name.replace(/-\d+$/, ""),
        solves: solves
    }
}

// Fórmulas do método básico de Square-1 (CuboVelocidade).
const basicAlgorithms: TrainingSetAlgorithm[] = [
    createAlgorithm("cube-shape-1", ["/ (4,2) / (-1,4) / (0,-3) /"]),
    createAlgorithm("cube-shape-2", ["/ (2,2) / (-1,0) / (-3,-3) /"]),
    createAlgorithm("cube-shape-3", ["/ (4,2) / (-1,-2) / (-3,-3) /"]),
    createAlgorithm("cube-shape-4", ["/ (4,0) / (0,1) / (-3,4) / (-1,-2) / (0,-3) /"]),
    createAlgorithm("cube-shape-5", ["/ (-2,0) / (-2,-3) / (-3,4) / (-1,-2) / (0,-3) /"]),
    createAlgorithm("corner-orientation-1", ["(4,-3) / (2,2) / (6,1)"]),
    createAlgorithm("corner-orientation-2", ["(0,-1) / (1,0) / (3,-3) / (-3,3) / (-1,6) / (-3,3) / (3,-2)"]),
    createAlgorithm("corner-orientation-3", ["(0,5) / (3,0) / (1,4) / (-1,-4) / (-3,6) / (-3,0) / (0,3) / (-3,-5)"]),
    createAlgorithm("edge-orientation-1", ["(4,0) / (-1,-1) / (-3,1)"]),
    createAlgorithm("edge-orientation-2", ["(0,2) / (1,0) / (3,-3) / (3,-3) / (0,-1) / (-3,3) / (-3,1)"]),
    createAlgorithm("edge-orientation-3", ["(1,0) / (0,3) / (3,0) / (-1,-1) / (-2,1) / (0,-3) / (-1,0)"]),
    createAlgorithm("corner-permutation-1", ["(3,2) / (3,0) / (-2,-2) / (-1,2) / (-3,-2)"]),
    createAlgorithm("corner-permutation-2", ["(0,5) / (-2,-2) / (0,6) / (2,2) / (0,1)"]),
    createAlgorithm("corner-permutation-3", ["(3,-1) / (0,-2) / (-3,0) / (-2,6) / (2,6) / (-3,6) / (2,0) / (3,1)"]),
    createAlgorithm("corner-permutation-4", ["/ (0,3) / (-3,0) / (3,-3) / (-3,0) / (0,3) / (0,-3)"]),
    createAlgorithm("corner-permutation-5", ["/ (3,3) / (3,0) / (3,3) / (0,-3) / (-3,-3) / (0,-3)"]),
    createAlgorithm("edge-permutation-1", ["(1,3) / (2,-1) / (1,1) / (-3,0) / (-1,-3)"]),
    createAlgorithm("edge-permutation-2", ["(3,5) / (1,1) / (0,6) / (-1,-1) / (-3,1)"]),
    createAlgorithm("edge-permutation-3", ["(1,0) / (0,-1) / (-3,0) / (5,0) / (6,1) / (-3,6) / (0,1) / (-1,6)"]),
    createAlgorithm("edge-permutation-4", ["/ (0,-3) / (3,3) / (3,6) / (0,1) / (-3,6) / (-3,-3) / (0,3) / (-1,0)"]),
    createAlgorithm("edge-permutation-5", ["(0,-1) / (3,6) / (1,6) / (3,6) / (6,-1) / (1,6) / (0,3) / (2,6) / (0,1)"]),
    createAlgorithm("parity", ["/ (3,3) / (1,0) / (-2,-2) / (2,0) / (2,2) / (-1,0) / (-3,-3) / (-2,0) / (3,3) / (3,0) / (-1,-1) / (-3,0) / (1,1) / (-4,-3)"]),
]

export default basicAlgorithms
