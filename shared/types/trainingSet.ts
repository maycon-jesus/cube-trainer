export type TrainingSetCategory = {
    id: string,
    name: string,
}

export type TrainingSet = {
    id: string,
    name: string,
    description: string,
    imageUrl: string,
    algorithmCount: number,
    categories: TrainingSetCategory[],
    puzzleId: string
}

export type TrainingSetAlgorithm = {
    id: string,
    name: string,
    imageUrl: string,
    solves: string[],
    categoryId?: string,
    setId: string,
    puzzleId: string
}