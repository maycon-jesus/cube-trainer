<template>
  <UModal v-model:open="model" :title="t('solve.details.title')" :ui="{ footer: 'justify-end' }">
    <template #body>
      <div class="flex flex-col gap-4">
        <p class="text-center font-mono text-5xl font-bold tabular-nums text-highlighted">
          {{ formatSolve(props.solve) }}
        </p>

        <div class="flex justify-center gap-2">
          <UButton label="DNF" :color="isDNF(props.solve) ? PENALTY_COLORS.dnf : 'neutral'"
            :variant="isDNF(props.solve) ? 'solid' : 'soft'" @click="emits('setPenalty', props.solve, 'dnf')" />
          <UButton label="+2" :color="isPlus2(props.solve) ? PENALTY_COLORS['+2'] : 'neutral'"
            :variant="isPlus2(props.solve) ? 'solid' : 'soft'" @click="emits('setPenalty', props.solve, '+2')" />
          <UButton :label="t('solve.details.delete')" color="error" variant="outline" icon="i-mdi-delete-outline"
            @click="emits('deleteSolve', props.solve)" />
        </div>

        <UCard v-if="props.solve.scramble" variant="subtle" :ui="{ body: 'p-3 sm:p-3' }">
          <p class="mb-1 text-xs text-muted">{{ t('solve.details.scramble') }}</p>
          <p v-for="(line, index) in getScrambleLines(props.solve.scramble)" :key="index"
            class="text-center font-mono">
            {{ line }}
          </p>
        </UCard>

        <UCard variant="subtle" :ui="{ body: 'p-3 sm:p-3' }">
          <p class="mb-1 text-xs text-muted">{{ t('solve.details.puzzle') }}</p>
          <div class="flex items-center gap-2">
            <IconPuzzle :puzzle-id="props.solve.puzzleId" class="size-6" />
            <span>{{ puzzleDef?.name || props.solve.puzzleId }}</span>
          </div>
        </UCard>

        <UCard v-if="algorithm" variant="subtle" :ui="{ body: 'p-3 sm:p-3' }">
          <p class="mb-1 text-xs text-muted">{{ t('solve.details.training') }}</p>
          <UUser :name="algorithm.name" :description="trainingSet?.name"
            :avatar="algorithm.imageUrl ? { src: algorithm.imageUrl, alt: algorithm.name, ui: { root: 'rounded-none bg-transparent', image: 'object-contain' } } : undefined" size="xl" />
        </UCard>

        <UCard variant="subtle" :ui="{ body: 'p-3 sm:p-3' }">
          <p class="mb-1 text-xs text-muted">{{ t('solve.details.date') }}</p>
          <p>{{ formatTimestamp(locale, props.solve.createdAt) }}</p>
        </UCard>
      </div>
    </template>

    <template #footer>
      <UButton :label="t('solve.details.close')" @click="model = false" />
    </template>
  </UModal>
</template>

<script setup lang="ts">
import type { Penalty, Solve } from '~/stores/db/solves';
const { locale, t } = useI18n()

const props = defineProps<{
  solve: Solve,
}>()
const emits = defineEmits<{
  (e: 'setPenalty', solve: Solve, penalty: Penalty): void
  (e: 'deleteSolve', solve: Solve): void
}>()
const model = defineModel<boolean>()

const puzzleKey = computed(() => props.solve.puzzleId)
const { data: puzzleDef } = useApiGetPuzzle().useAsyncData(puzzleKey)

const algorithmApi = useApiGetAlgorithm()
const algorithmId = computed(() => props.solve.trainingAlgorithmId)
const { data: algorithm } = useAsyncData(
  () => `solve-details-algorithm-${locale.value}-${props.solve.puzzleId}-${props.solve.trainingAlgorithmId}`,
  () => algorithmId.value
    ? algorithmApi.$fetch(props.solve.puzzleId, algorithmId.value)
    : Promise.resolve(null),
)

const trainingSetApi = useApiGetPuzzleTrainingSet()
const { data: trainingSet } = useAsyncData(
  () => `solve-details-training-set-${locale.value}-${props.solve.puzzleId}-${algorithm.value?.setId}`,
  () => algorithm.value?.setId
    ? trainingSetApi.$fetch(props.solve.puzzleId, algorithm.value.setId)
    : Promise.resolve(null),
)
</script>
