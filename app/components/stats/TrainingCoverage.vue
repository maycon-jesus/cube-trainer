<template>
  <StatsSection :title="t('training.coverage.title')" :description="t('training.coverage.description')"
    icon="i-mdi-view-grid-outline">
    <div v-if="loading" class="flex flex-col gap-3">
      <USkeleton v-for="i in 3" :key="i" class="h-14 rounded-lg" />
    </div>
    <div v-else-if="rows.length" class="flex flex-col gap-3">
      <div v-for="row in rows" :key="row.id" class="flex items-center gap-3">
        <NuxtImg :src="row.imageUrl" :alt="row.name" width="40" height="40" loading="lazy"
          class="size-10 shrink-0 rounded-md bg-elevated/50" />
        <div class="min-w-0 flex-1">
          <div class="mb-1 flex items-baseline justify-between gap-2">
            <span class="truncate text-sm font-semibold">{{ row.name }}</span>
            <span class="text-xs whitespace-nowrap text-muted tabular-nums">
              <span class="font-semibold text-default">{{ row.practiced }}</span>/{{ row.total }}
              · {{ t('training.coverage.solves', { count: row.solves }, row.solves) }}
            </span>
          </div>
          <UProgress :model-value="row.practiced" :max="Math.max(1, row.total)" size="sm"
            :color="row.practiced >= row.total ? 'success' : 'primary'" />
        </div>
        <UButton icon="i-mdi-play" size="xs" color="neutral" variant="ghost" :to="row.to"
          :aria-label="t('training.train', { name: row.name })" />
      </div>
    </div>
    <UEmpty v-else :title="t('training.coverage.empty')" icon="i-mdi-view-grid-outline" variant="naked"
      class="min-h-32" />
  </StatsSection>
</template>

<script setup lang="ts">
import type { CaseStat } from '~/utils/stats'

const props = defineProps<{
  puzzleId: string
  sets: TrainingSet[]
  algorithms: TrainingSetAlgorithm[]
  cases: CaseStat[]
  loading?: boolean
}>()

const { t } = useI18n({ useScope: 'local' })
const localePath = useLocalePath()

const rows = computed(() => {
  const byCase = new Map(props.cases.map((c) => [c.id, c]))
  return props.sets.map((set) => {
    const algorithms = props.algorithms.filter((a) => a.setId === set.id)
    const practiced = algorithms.filter((a) => byCase.has(a.id))
    return {
      id: set.id,
      name: set.name,
      imageUrl: set.imageUrl,
      total: algorithms.length || set.algorithmCount,
      practiced: practiced.length,
      solves: practiced.reduce((sum, a) => sum + byCase.get(a.id)!.count, 0),
      to: localePath(`/training/${props.puzzleId}/${set.id}`),
    }
  }).sort((a, b) => b.solves - a.solves)
})
</script>

<i18n src="./TrainingCoverage.i18n.json"></i18n>
