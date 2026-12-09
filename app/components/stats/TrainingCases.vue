<template>
  <StatsSection :title="t('training.cases.title')" :description="viewDescription" icon="i-mdi-format-list-bulleted-square">
    <template #actions>
      <div class="flex flex-wrap items-center gap-2">
        <USelect v-if="sets.length > 1" v-model="setFilter" :items="setItems" size="xs" class="w-44" />
        <UTabs v-model="view" :items="views" :content="false" size="xs" />
      </div>
    </template>

    <div v-if="loading" class="flex flex-col gap-2">
      <USkeleton v-for="i in 5" :key="i" class="h-14 rounded-lg" />
    </div>
    <template v-else-if="visibleRows.length">
      <div class="overflow-x-auto">
        <table class="w-full min-w-[640px] text-sm">
          <thead>
            <tr class="text-xs text-muted">
              <th class="pb-2 text-start font-medium">{{ t('training.cases.case') }}</th>
              <th class="pb-2 text-end font-medium">{{ t('training.cases.solves') }}</th>
              <th class="pb-2 text-end font-medium">ao5</th>
              <th class="pb-2 text-end font-medium">{{ t('training.cases.mean') }}</th>
              <th class="pb-2 text-end font-medium">{{ t('training.cases.best') }}</th>
              <th class="pb-2 text-end font-medium">{{ t('training.cases.trend') }}</th>
              <th class="pb-2 text-end font-medium">{{ t('training.cases.last') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-default">
            <tr v-for="row in visibleRows" :key="row.id" :class="{ 'opacity-60': !row.stat }">
              <td class="py-2">
                <div class="flex items-center gap-2.5">
                  <NuxtImg :src="row.imageUrl" :alt="row.name" width="36" height="36" loading="lazy"
                    class="size-9 shrink-0 rounded-md bg-elevated/50" />
                  <div class="min-w-0">
                    <div class="truncate font-semibold">{{ row.name }}</div>
                    <div class="truncate text-xs text-muted">{{ row.setName }}</div>
                  </div>
                </div>
              </td>
              <td class="py-2 text-end tabular-nums">{{ row.stat?.count ?? 0 }}</td>
              <td class="py-2 text-end font-mono tabular-nums">{{ formatMs(row.stat?.ao5) }}</td>
              <td class="py-2 text-end font-mono tabular-nums text-highlighted">
                <span class="inline-flex items-center justify-end gap-1">
                  <span v-if="row.slow" class="size-1.5 rounded-full bg-warning" :title="t('training.cases.slowHint')" />
                  {{ formatMs(row.stat?.mean) }}
                </span>
              </td>
              <td class="py-2 text-end font-mono tabular-nums text-success">{{ formatMs(row.stat?.best) }}</td>
              <td class="py-2 text-end">
                <span v-if="row.stat?.improvement != null" class="font-mono text-xs font-semibold tabular-nums"
                  :class="row.stat.improvement <= -0.02 ? 'text-success' : row.stat.improvement >= 0.02 ? 'text-warning' : 'text-muted'">
                  {{ row.stat.improvement <= 0 ? '↓' : '↑' }} {{ formatPercent(Math.abs(row.stat.improvement), 0) }}
                </span>
                <span v-else class="text-muted">—</span>
              </td>
              <td class="py-2 text-end text-xs text-muted whitespace-nowrap">
                {{ row.stat ? formatShortDate(row.stat.lastAt) : t('training.cases.never') }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-if="sortedRows.length > LIMIT" class="mt-3 flex justify-center">
        <UButton :label="expanded ? t('training.cases.showLess') : t('training.cases.showAll', { count: sortedRows.length })"
          :icon="expanded ? 'i-mdi-chevron-up' : 'i-mdi-chevron-down'" color="neutral" variant="ghost" size="sm"
          @click="expanded = !expanded" />
      </div>
    </template>
    <UEmpty v-else :title="t('training.cases.empty')" icon="i-mdi-shape-outline" variant="naked" class="min-h-40" />
  </StatsSection>
</template>

<script setup lang="ts">
import type { CaseStat } from '~/utils/stats'

const props = defineProps<{
  sets: TrainingSet[]
  algorithms: TrainingSetAlgorithm[]
  cases: CaseStat[]
  loading?: boolean
}>()

const { t } = useI18n({ useScope: 'local' })
const { formatPercent, formatShortDate } = useStatsFormat()

const LIMIT = 10
const ALL = '__all__'

type View = 'attention' | 'least' | 'improved' | 'all'
const view = ref<View>('attention')
const setFilter = ref<string>(ALL)
const expanded = ref(false)

watch([view, setFilter], () => {
  expanded.value = false
})

const views = computed(() => (['attention', 'least', 'improved', 'all'] as const).map((value) => ({
  label: t(`training.cases.views.${value}.label`),
  value,
})))
const viewDescription = computed(() => t(`training.cases.views.${view.value}.description`))

const setItems = computed(() => [
  { label: t('training.cases.allSets'), value: ALL },
  ...props.sets.map((s) => ({ label: s.name, value: s.id })),
])

type Row = {
  id: string
  name: string
  imageUrl: string
  setName: string
  stat: CaseStat | null
  /** Clearly slower than the typical case of its set. */
  slow: boolean
}

const rows = computed<Row[]>(() => {
  const byCase = new Map(props.cases.map((c) => [c.id, c]))
  const setNames = new Map(props.sets.map((s) => [s.id, s.name]))

  // Median case mean per set, to flag the cases that lag behind their siblings.
  const medianBySet = new Map<string, number>()
  for (const set of props.sets) {
    const means = props.algorithms
      .filter((a) => a.setId === set.id)
      .map((a) => byCase.get(a.id))
      .filter((c): c is CaseStat => !!c && c.mean !== null && c.count >= 3)
      .map((c) => c.mean!)
      .sort((a, b) => a - b)
    const median = percentile(means, 0.5)
    if (median !== null && means.length >= 3) medianBySet.set(set.id, median)
  }

  return props.algorithms
    .filter((a) => setFilter.value === ALL || a.setId === setFilter.value)
    .map((a) => {
      const stat = byCase.get(a.id) ?? null
      const median = medianBySet.get(a.setId)
      return {
        id: a.id,
        name: a.name,
        imageUrl: a.imageUrl,
        setName: setNames.get(a.setId) ?? '',
        stat,
        slow: !!stat?.mean && stat.count >= 3 && median !== undefined && stat.mean > median * 1.15,
      }
    })
})

const sortedRows = computed(() => {
  const list = [...rows.value]
  switch (view.value) {
    case 'attention':
      // Slowest relative to their set first; only cases with enough data.
      return list
        .filter((r) => r.stat?.mean != null && r.stat.count >= 3)
        .sort((a, b) => Number(b.slow) - Number(a.slow) || b.stat!.mean! - a.stat!.mean!)
    case 'least':
      return list.sort((a, b) => (a.stat?.count ?? 0) - (b.stat?.count ?? 0)
        || (a.stat?.lastAt ?? 0) - (b.stat?.lastAt ?? 0))
    case 'improved':
      return list
        .filter((r) => r.stat?.improvement != null)
        .sort((a, b) => a.stat!.improvement! - b.stat!.improvement!)
    default:
      return list
  }
})

const visibleRows = computed(() => (expanded.value ? sortedRows.value : sortedRows.value.slice(0, LIMIT)))
</script>

<i18n src="./TrainingCases.i18n.json"></i18n>
