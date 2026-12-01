<template>
  <section class="flex scroll-mt-20 flex-col gap-4">
    <UPageHeader :title="props.set.name" :description="props.set.description" class="py-0 border-none">
      <template #headline>
        <slot name="headline" />
      </template>
      <template #links>
        <UButton :label="t('training.trainAll', { set: props.set.name })" icon="i-mdi-play" class="rounded-full"
          @click="$emit('train-set', set)" />
      </template>
    </UPageHeader>

    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      <TrainingAlgorithmCard v-for="algorithm in props.algorithms" :key="algorithm.id" :algorithm="algorithm"
        :selected="selectedIds?.has(algorithm.id)" @train="$emit('train', $event)"
        @add-to-list="$emit('add-to-list', $event)" />
    </div>
  </section>
</template>

<script setup lang="ts">
const { t } = useI18n()

const props = defineProps<{
  set: TrainingSet
  algorithms: TrainingSetAlgorithm[]
  selectedIds?: Set<string>
}>()

defineEmits<{
  (e: 'train' | 'add-to-list', algorithm: TrainingSetAlgorithm): void
  (e: 'train-set', set: TrainingSet): void
}>()
</script>
