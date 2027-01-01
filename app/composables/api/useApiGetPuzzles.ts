type ResponseData = {
    id: string,
    name: string,
    imageUrl: string,
    isWcaOfficial: boolean
    hasPatterns: boolean
    hasTrainingSets: boolean
    trainingSetCount: number
    trainingCaseCount: number
}[]

export function useApiGetPuzzles() {
    const { locale } = useNuxtApp().$i18n
    return {
        $fetch: () => {
            return $fetch<ResponseData>(`/api/${locale.value}/puzzles`, {
                retry: 3,
                retryDelay: 3000,
            })
        },
        useAsyncData: function () {
            return useAsyncData(this.getId(), () => this.$fetch())
        },
        useFetch: function () {
            return useFetch<ResponseData>(`/api/${locale.value}/puzzles`)
        },
        getId: () => {
            return computed(() => `api-${locale.value}-puzzles`)
        }
    }
}
