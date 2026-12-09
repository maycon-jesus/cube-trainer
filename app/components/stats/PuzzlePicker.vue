<template>
  <div class="flex flex-col gap-3 rounded-lg bg-linear-to-r from-primary/10 to-transparent p-4 ring ring-primary/20 sm:flex-row sm:items-center">
    <div class="flex min-w-0 flex-1 items-center gap-3">
      <IconPuzzle v-if="model" :puzzle-id="model" class="size-10 shrink-0" />
      <div class="min-w-0">
        <h2 class="truncate text-lg font-bold text-highlighted">{{ selectedName }}</h2>
        <p class="text-xs text-muted">{{ description }}</p>
      </div>
    </div>

    <USelectMenu v-model="model" :items="items" value-key="value" :search-input="false"
      :aria-label="t('puzzle.choose')" class="w-full sm:w-64">
      <template #leading>
        <IconPuzzle v-if="model" :puzzle-id="model" class="size-5 shrink-0 text-dimmed" />
      </template>
      <template #item-leading="{ item }">
        <IconPuzzle :puzzle-id="item.value" class="size-5 shrink-0 text-dimmed" />
      </template>
      <template #item-trailing="{ item }">
        <span class="text-xs text-muted tabular-nums">{{ item.count.toLocaleString() }}</span>
      </template>
    </USelectMenu>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  /** Solve count per puzzle id, shown next to each option. */
  counts: Map<string, number>
  /** Only list puzzles that have training sets. */
  trainingOnly?: boolean
  description: string
}>()

const model = defineModel<string>({ required: true })

const { t } = useI18n({ useScope: 'local' })
const { data: puzzles } = useApiGetPuzzles().useAsyncData()

const items = computed(() => (puzzles.value ?? [])
  .filter((p) => !props.trainingOnly || p.hasTrainingSets)
  .map((p) => ({ value: p.id, label: p.name, count: props.counts.get(p.id) ?? 0 }))
  // Puzzles you actually practice first, keeping the catalog order otherwise.
  .sort((a, b) => Number(b.count > 0) - Number(a.count > 0)))

const selectedName = computed(() => items.value.find((i) => i.value === model.value)?.label ?? model.value)
</script>

<i18n src="./PuzzlePicker.i18n.json"></i18n>
