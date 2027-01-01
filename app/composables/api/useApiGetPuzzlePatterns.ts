type ResponseData = Pattern[]

export function useApiGetPuzzlePatterns() {
    const { locale } = useNuxtApp().$i18n
    return {
        $fetch: (puzzleId: string) => {
            return $fetch<ResponseData>(`/api/${locale.value}/puzzle/${puzzleId}/patterns`, {
                retry: 3,
                retryDelay: 3000,
            })
        },
        useAsyncData: function (puzzleId: string) {
            return useAsyncData(this.getId(puzzleId), () => this.$fetch(puzzleId))
        },
        getId: (puzzleId: string) => {
            return computed(() => `api-${locale.value}-puzzle-${puzzleId}-patterns`)
        }
    }
}