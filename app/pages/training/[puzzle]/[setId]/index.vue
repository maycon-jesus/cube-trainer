<template>
  <div class="mx-auto flex w-full max-w-7xl flex-col gap-6 pb-24">
    <TrainingSection v-if="trainingSet" :set="trainingSet" :algorithms="algorithms ?? []" :selected-ids="selectedIds"
      @add-to-list="toggleSelection" @train="trainSingle" @train-set="trainSet" @train-category="trainCategory">
      <template #headline>
        <UButton :label="t(`training.${puzzleId}.header.title`)" icon="i-mdi-arrow-left" color="neutral"
          variant="link" class="px-0" :to="localePath(`/training/${puzzleId}`)" />
      </template>
    </TrainingSection>

    <TrainingSelectionToolbar :count="selectedAlgorithms.length" @train="trainSelected" @clear="clearSelection"
      @create-playlist="playlistDialogOpen = true" />

    <TrainingPlaylistDialog v-model="playlistDialogOpen" :preset="playlistPreset" @saved="onPlaylistSaved" />
  </div>
</template>

<script setup lang="ts">
import { useCustomTimerStore } from '~/stores/customTimer';
import type { TrainingCase } from '~/stores/db/trainingPlaylists';

const route = useRoute()
const puzzleId = route.params.puzzle as string
const setId = route.params.setId as string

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

usePageSeo(`puzzle.${puzzleId}.sets.${setId}`, { t })

const customTimerStore = useCustomTimerStore()

// Algorithms picked via "add to list" build a selection surfaced in the toolbar.
const selectedAlgorithms = ref<TrainingSetAlgorithm[]>([])
const selectedIds = computed(() => new Set(selectedAlgorithms.value.map((a) => a.id)))

const playlistDialogOpen = ref(false)
const playlistPreset = computed(() => ({
  puzzleId,
  trainingCases: selectedAlgorithms.value.map<TrainingCase>((a) => ({ setId, algorithmId: a.id })),
}))

onMounted(() => {
  customTimerStore.useTrainingSetDefault(puzzleId)
})

const { data: trainingSet } = await useApiGetPuzzleTrainingSet().useAsyncData(puzzle.value.id, setId)
if (!trainingSet.value) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Training set not found'
  })
}

const { data: algorithms } = await useApiGetPuzzleTrainingSetAlgorithms().useAsyncData(puzzle.value.id, setId)
if (!algorithms.value) {
  throw createError({
    statusCode: 404,
    statusMessage: 'Training set has not algorithms'
  })
}

function toggleSelection(algorithm: TrainingSetAlgorithm) {
  const index = selectedAlgorithms.value.findIndex((a) => a.id === algorithm.id)
  if (index >= 0) {
    selectedAlgorithms.value.splice(index, 1)
  } else {
    selectedAlgorithms.value.push(algorithm)
  }
}

function clearSelection() {
  selectedAlgorithms.value = []
}

function onPlaylistSaved() {
  playlistDialogOpen.value = false
  clearSelection()
}

function trainSingle(algorithm: TrainingSetAlgorithm) {
  customTimerStore.useTrainingSetDefault(puzzleId)
  customTimerStore.addAlgorithmToTrainingSet(algorithm)
  navigateTo(localePath({ name: 'training-timer' }))
}

function trainSelected() {
  if (!selectedAlgorithms.value.length) return
  customTimerStore.useTrainingSetDefault(puzzleId)
  for (const algorithm of selectedAlgorithms.value) {
    customTimerStore.addAlgorithmToTrainingSet(algorithm)
  }
  navigateTo(localePath({ name: 'training-timer' }))
}

function trainCategory(category: TrainingSetCategory, categoryAlgorithms: TrainingSetAlgorithm[]) {
  if (!trainingSet.value || !categoryAlgorithms.length) return
  customTimerStore.useTrainingSet({
    ...trainingSet.value,
    name: `${trainingSet.value.name} · ${category.name}`,
    algorithmCount: categoryAlgorithms.length,
  }, categoryAlgorithms)
  navigateTo(localePath({ name: 'training-timer' }))
}

function trainSet(set: TrainingSet) {
  customTimerStore.useTrainingSet(set, algorithms.value ?? [])
  navigateTo(localePath({ name: 'training-timer' }))
}
</script>

<i18n src="../index.i18n.json"></i18n>
