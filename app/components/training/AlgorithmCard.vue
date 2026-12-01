<template>
  <UCard class="transition hover:-translate-y-0.5 hover:shadow-lg"
    :class="selected ? 'bg-primary/5 ring-primary' : 'hover:ring-primary/50'"
    :ui="{ root: 'flex flex-col', header: 'flex justify-center bg-elevated/50 p-3 sm:p-3', body: 'flex flex-1 flex-col gap-4 p-4 sm:p-4' }">
    <template #header>
      <NuxtImg :src="algorithm.imageUrl" :alt="algorithm.name" width="200" height="200" class="aspect-square rounded-lg" />
    </template>

    <div class="flex flex-col gap-1">
      <h3 class="mb-1 font-bold text-highlighted">{{ algorithm.name }}</h3>
      <code v-for="(solve, i) in algorithm.solves" :key="i"
        class="rounded-md bg-primary/10 px-2 py-1 font-mono break-words">{{ solve }}</code>
    </div>

    <UCollapsible v-model:open="showSetup" @update:open="onSetupToggle">
      <UButton :label="t('training.setup')" icon="i-mdi-cube-scan" trailing-icon="i-mdi-chevron-down" color="neutral"
        variant="link" size="sm" class="group px-0" :ui="{ trailingIcon: 'transition-transform group-data-[state=open]:rotate-180' }" />
      <template #content>
        <div class="flex items-center gap-1 pt-1">
          <code class="flex-1 rounded-md bg-elevated px-2 py-1 font-mono break-words">
            <template v-if="setup">{{ setup }}</template>
            <UIcon v-else name="i-mdi-loading" class="animate-spin" />
          </code>
          <UButton icon="i-mdi-refresh" color="neutral" variant="ghost" size="sm" :loading="loadingSetup"
            :aria-label="t('training.regenerateSetup')" @click="generateSetup" />
        </div>
      </template>
    </UCollapsible>

    <div>
      <p class="mb-1 text-end text-xs text-muted">{{ t('training.solveCount', caseSolves.length) }}</p>
      <div class="flex flex-wrap gap-2">
        <div v-for="stat in statTiles" :key="stat.label"
          class="flex flex-1 flex-col items-center rounded-md bg-elevated/50 px-3 py-1">
          <span class="text-xs text-muted">{{ stat.label }}</span>
          <span class="font-mono text-sm font-bold">{{ formatMs(stat.value) }}</span>
        </div>
      </div>
    </div>

    <div class="mt-auto flex items-center justify-end gap-2">
      <UTooltip :text="selected ? t('training.removeFromList') : t('training.addToList')">
        <UButton :icon="selected ? 'i-mdi-playlist-check' : 'i-mdi-playlist-plus'" :color="selected ? 'primary' : 'neutral'"
          :variant="selected ? 'solid' : 'soft'" :aria-label="selected ? t('training.removeFromList') : t('training.addToList')"
          @click="$emit('add-to-list', algorithm)" />
      </UTooltip>
      <UButton :label="t('training.train')" icon="i-mdi-play" class="rounded-full" @click="$emit('train', algorithm)" />
    </div>
  </UCard>
</template>

<script setup lang="ts">
import { useSolvesStore } from '~/stores/db/solves';
import { bestOf, formatMs, trainingAverages } from '~/utils/stats';
import { puzzlesDefinition } from '~~/lib/puzzle/puzzlesDefinition';

const { t } = useI18n()

const props = defineProps<{
  algorithm: TrainingSetAlgorithm
  selected?: boolean
}>()
defineEmits<{
  (e: 'train' | 'add-to-list', algorithm: TrainingSetAlgorithm): void
}>()

const solvesStore = useSolvesStore()

const showSetup = ref(false)
const setup = ref('')
const loadingSetup = ref(false)

const puzzleDefinition = computed(() => puzzlesDefinition[props.algorithm.puzzleId])

async function generateSetup() {
  loadingSetup.value = true
  setup.value = ''
  try {
    if (puzzleDefinition.value?.generateAlgorithmSetup) {
      setup.value = await puzzleDefinition.value.generateAlgorithmSetup(props.algorithm.solves[0] ?? '')
    }
  }
  finally {
    loadingSetup.value = false
  }
}

function onSetupToggle(open: boolean) {
  if (open && !setup.value && !loadingSetup.value) generateSetup()
}

const caseSolves = computed(() => solvesStore.getByTrainingAlgorithmId(props.algorithm.id))

const statTiles = computed(() => [
  { label: t('statLabels.best'), value: bestOf(caseSolves.value) },
  ...trainingAverages(caseSolves.value).map((avg) => ({
    label: t(`statLabels.${avg.label}`),
    value: avg.value,
  })),
])
</script>
