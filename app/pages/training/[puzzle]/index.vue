<template>
  <div class="mx-auto flex w-full max-w-7xl flex-col gap-6">
    <UPageHeader :title="t(`training.${puzzleId}.header.title`)" :description="t(`training.${puzzleId}.header.subtitle`)"
      class="py-0 border-none">
      <template #headline>
        <UButton :label="t('training.title')" icon="i-mdi-arrow-left" color="neutral" variant="link" class="px-0"
          :to="localePath('/training')" />
      </template>
      <template v-if="setItems.length" #links>
        <UBadge :label="t('training.sets', setItems.length)" icon="i-mdi-layers-triple-outline" color="neutral"
          variant="subtle" size="lg" />
      </template>
    </UPageHeader>

    <TrainingPuzzleSelector :items="setItems" />
  </div>
</template>

<script setup lang="ts">
import { useApiGetPuzzleTrainingSets } from '~/composables/api/useApiGetPuzzleTrainingSets';

const puzzleId = useRoute().params.puzzle as string

const { data: puzzle } = await useApiGetPuzzle().useAsyncData(puzzleId)
if (!puzzle.value) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Puzzle not found'
  })
}
if (!puzzle.value.hasTrainingSets) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Puzzle does not have training sets'
  })
}

const localePath = useLocalePath()
const { t } = useI18n()

usePageSeo(`puzzle.${puzzleId}`, { t })

const { data: trainingSets } = await useApiGetPuzzleTrainingSets().useAsyncData(puzzleId)

// Nome e descrição já vêm traduzidos da API.
const setItems = computed(() =>
  (trainingSets.value ?? []).map((set) => ({
    title: set.name,
    puzzleId: set.puzzleId,
    value: set.id,
    imageUrl: set.imageUrl || undefined,
    path: localePath(`/training/${puzzleId}/${set.id}`),
    meta: set.description || undefined,
    badge: t('training.caseCount', set.algorithmCount),
    badgeIcon: 'i-mdi-view-grid-outline',
  })),
)
</script>

<i18n src="./index.i18n.json"></i18n>
