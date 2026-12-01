<template>
  <UModal v-model:open="model" :ui="{ footer: 'justify-end' }" scrollable>
    <template #title>
      <span class="flex items-center gap-2">
        {{ name }}
        <UBadge v-if="pattern" :label="t(`patterns.difficulty.${pattern.difficulty}`)" :color="difficultyColor"
          variant="subtle" size="sm" />
      </span>
    </template>

    <template #body>
      <div v-if="pattern" class="flex flex-col gap-4">
        <div class="flex justify-center rounded-lg bg-elevated/50 p-4">
          <NuxtImg :src="pattern.imageUrl" :alt="name" width="320" height="320"
            class="h-auto w-full max-w-[320px] rounded-lg" />
        </div>

        <p v-if="description" class="text-sm text-muted">{{ description }}</p>

        <PatternMoveList :title="t('patterns.algorithm')" :subtitle="t('patterns.fromSolved')"
          :moves="pattern.algorithm" />
        <PatternMoveList :title="t('patterns.reverse')" :subtitle="t('patterns.backToSolved')"
          :moves="reverseAlgorithm" />
      </div>
    </template>

    <template #footer>
      <UButton :label="t('patterns.close')" @click="model = false" />
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { puzzlesDefinition } from '~~/lib/puzzle/puzzlesDefinition';

const { t } = useI18n()

const props = defineProps<{
  pattern: Pattern | null
}>()
const model = defineModel<boolean>()

const name = computed(() => props.pattern?.name ?? '')
const description = computed(() => props.pattern?.description ?? '')
const reverseAlgorithm = computed(() => props.pattern ? puzzlesDefinition[props.pattern.puzzleId]?.invertScramble?.(props.pattern.algorithm) ?? '' : '')
const difficultyColor = computed(() => props.pattern ? patternDifficultyColor(props.pattern.difficulty) : undefined)
</script>
