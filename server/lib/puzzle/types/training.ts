export type TrainingSetCategory = {
    id: string,
    name: string,
}

export type TrainingSet = {
    name: string,
    id: string,
    description: string,
    imageUrl: string,
    categories: TrainingSetCategory[],
    algorithms: TrainingSetAlgorithm[],
}

export type TrainingSetAlgorithm = {
    name: string,
    id: string,
    imageUrl: string,
    categoryId?: string,
    solves: string[]
}