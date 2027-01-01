<script setup lang="ts">
const puzzleId = useRoute().params.puzzle as string
const puzzle = useApiGetPuzzle().useAsyncData(puzzleId)
if (!puzzle.data) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Puzzle not found'
  })
}

const { data: patterns } = await useApiGetPuzzlePatterns().useAsyncData(puzzleId)
if (!patterns.value) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Puzzle does not have patterns'
  })
}

const localePath = useLocalePath()
const { t } = useI18n()

usePageSeo(`patterns.puzzles.${puzzleId}`, { t })
useJsonldPuzzlePatterns({ t, puzzleId, patterns: () => patterns.value ?? [] })

const difficulties: PatternDifficulty[] = ['easy', 'medium', 'hard']

const difficulty = ref<PatternDifficulty>()

const selectedPattern = ref<Pattern | null>(null)
const detailsOpen = ref(false)

const filteredPatterns = computed(() =>
  patterns.value?.filter((pattern: any) => !difficulty.value || pattern.difficulty === difficulty.value) ?? [],
)

function openDetails(pattern: Pattern) {
  selectedPattern.value = pattern
  detailsOpen.value = true
}

</script>

<template>
  <div class="mx-auto flex w-full max-w-7xl flex-col gap-6">
    <UPageHeader :title="t(`patterns.${puzzleId}.header.title`)" :description="t(`patterns.${puzzleId}.header.subtitle`)"
      class="py-0 border-none">
      <template #headline>
        <UButton :label="t('patterns.title')" icon="i-mdi-arrow-left" color="neutral" variant="link" class="px-0"
          :to="localePath('/patterns')" />
      </template>
      <template #links>
        <UBadge :label="t('patterns.patternCount', patterns!.length)" icon="i-mdi-view-grid-outline" color="neutral"
          variant="subtle" size="lg" />
      </template>
    </UPageHeader>

    <UAlert :description="t('patterns.tip')" icon="i-mdi-lightbulb-on-outline" color="info" variant="subtle" />

    <div class="flex flex-wrap gap-2">
      <UButton v-for="value in difficulties" :key="value" :label="t(`patterns.difficulty.${value}`)"
        :color="difficulty === value ? 'primary' : 'neutral'" :variant="difficulty === value ? 'soft' : 'outline'"
        :icon="difficulty === value ? 'i-mdi-check' : undefined" class="rounded-full"
        @click="difficulty = difficulty === value ? undefined : value" />
    </div>

    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      <PatternCard v-for="pattern in filteredPatterns" :key="pattern.id" :pattern="pattern" @details="openDetails" />
    </div>

    <UEmpty v-if="!filteredPatterns.length" :title="t('patterns.empty')" icon="i-mdi-cube-outline" />

    <PatternDetailsDialog v-model="detailsOpen" :pattern="selectedPattern" />
  </div>
</template>

<i18n src="./index.i18n.json"></i18n>
