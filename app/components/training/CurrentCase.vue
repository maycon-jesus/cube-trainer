<template>
  <div class="flex flex-col gap-2">
    <UUser :name="props.algorithm.name" :description="t('training.currentCase')"
      :avatar="props.algorithm.imageUrl ? { src: props.algorithm.imageUrl, alt: props.algorithm.name, ui: { root: 'rounded-none bg-transparent', image: 'object-contain' } } : undefined"
      size="xl" />

    <!-- Compact (fullscreen timer): solutions always visible, nothing to click. -->
    <div v-if="props.compact" v-show="!props.hideSolutions" class="flex flex-col gap-1">
      <code v-for="(solution, i) in props.algorithm.solves" :key="i"
        class="rounded-md bg-primary/10 px-2 py-1 font-mono text-sm break-words">{{ solution }}</code>
    </div>

    <UCollapsible v-else v-model:open="showSolutions">
      <UButton :label="showSolutions ? t('training.hideSolutions') : t('training.showSolutions')"
        icon="i-mdi-lightbulb-on-outline" trailing-icon="i-mdi-chevron-down" color="neutral" variant="link" size="sm"
        class="group px-0" :ui="{ trailingIcon: 'transition-transform group-data-[state=open]:rotate-180' }" />
      <template #content>
        <div class="flex flex-col gap-1 pt-1">
          <code v-for="(solution, i) in props.algorithm.solves" :key="i"
            class="rounded-md bg-primary/10 px-2 py-1 font-mono break-words">{{ solution }}</code>
          <span v-if="props.algorithm.solves.length === 0" class="px-2 text-sm text-muted">
            {{ t('training.noSolutions') }}
          </span>
        </div>
      </template>
    </UCollapsible>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  algorithm: TrainingSetAlgorithm
  /** Non-interactive: solutions shown directly instead of behind a toggle (e.g. over the fullscreen timer). */
  compact?: boolean
  /** Compact only: leaves the solutions out. */
  hideSolutions?: boolean
}>()

const { t } = useI18n()

const showSolutions = ref(false)

watch(() => props.algorithm.id, () => {
  showSolutions.value = false
})
</script>
