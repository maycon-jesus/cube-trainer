<template>
  <section class="flex scroll-mt-20 flex-col gap-4">
    <UPageHeader :title="props.set.name" :description="props.set.description" class="py-0 border-none">
      <template #headline>
        <slot name="headline" />
      </template>
      <template #links>
        <UButton :label="t('training.trainAll', { set: props.set.name })" icon="i-mdi-play"
          @click="$emit('train-set', set)" />
      </template>
    </UPageHeader>

    <div v-for="group in groups" :key="group.category?.id ?? 'uncategorized'" class="flex flex-col gap-3">
      <div v-if="group.category" class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="text-lg font-semibold">{{ group.category.name }}</h3>
        <UButton :label="t('training.trainCategory', { category: group.category.name })" icon="i-mdi-play"
          color="neutral" variant="subtle" size="sm"
          @click="$emit('train-category', group.category, group.algorithms)" />
      </div>
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <TrainingAlgorithmCard v-for="algorithm in group.algorithms" :key="algorithm.id" :algorithm="algorithm"
          :selected="selectedIds?.has(algorithm.id)" @train="$emit('train', $event)"
          @add-to-list="$emit('add-to-list', $event)" />
      </div>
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
  (e: 'train-category', category: TrainingSetCategory, algorithms: TrainingSetAlgorithm[]): void
}>()

const groups = computed(() => {
  const categories = props.set.categories
  const byCategory = categories.map((category) => ({
    category: category as TrainingSetCategory | undefined,
    algorithms: props.algorithms.filter((algorithm) => algorithm.categoryId === category.id),
  }))
  const known = new Set(categories.map((category) => category.id))
  const uncategorized = props.algorithms.filter((algorithm) => !algorithm.categoryId || !known.has(algorithm.categoryId))
  return [
    ...byCategory,
    { category: undefined, algorithms: uncategorized },
  ].filter((group) => group.algorithms.length > 0)
})
</script>

<i18n src="./Section.i18n.json"></i18n>
