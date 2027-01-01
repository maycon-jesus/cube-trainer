<script setup lang="ts">
const { t } = useI18n()

usePageSeo('patterns', { t })

const { data: puzzles } = useApiGetPuzzles().useAsyncData()

const sections = computed(() => puzzles.value?.filter(p => p.hasPatterns) ?? [])

const selectedPattern = ref<Pattern | null>(null)
const selectedPuzzleId = ref<string | null>(null)
const detailsOpen = ref(false)

const sectionsJsonld = computed(() => sections.value.map(puzzle => {
  return {
    name: t(`seo.patterns.puzzles.${puzzle.id}.title`),
    description: t(`seo.patterns.puzzles.${puzzle.id}.description`),
    url: `/patterns/${puzzle.id}`,
    imageUrl: puzzle.imageUrl
  }
}))

useJsonldPatterns({ t, items: sectionsJsonld })

function openDetails(pattern: Pattern, puzzleId: string) {
  selectedPattern.value = pattern
  selectedPuzzleId.value = puzzleId
  detailsOpen.value = true
}
</script>

<template>
  <div class="mx-auto flex w-full max-w-7xl flex-col gap-6">
    <UPageHeader :title="t('patterns.title')" :description="t('patterns.subtitle')" class="py-0 border-none" />

    <UAlert :description="t('patterns.tip')" icon="i-mdi-lightbulb-on-outline" color="info" variant="subtle" />

    <PatternSection v-for="puzzle in sections" :key="puzzle.id" :puzzle="puzzle" @details="openDetails" />

    <UEmpty v-if="!sections.length" :title="t('patterns.empty')" icon="i-mdi-cube-outline" />

    <PatternDetailsDialog v-model="detailsOpen" :pattern="selectedPattern" />
  </div>
</template>

<i18n src="./index.i18n.json"></i18n>
