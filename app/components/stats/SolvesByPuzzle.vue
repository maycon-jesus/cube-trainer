<template>
  <StatsSection :title="t('stats.byPuzzle.title')">
    <div v-if="rows.length" class="flex flex-col gap-3.5">
      <div v-for="row in rows" :key="row.puzzle" class="flex items-center gap-3">
        <IconPuzzle :puzzle-id="row.puzzle" class="size-7 shrink-0" />
        <div class="min-w-0 flex-1">
          <div class="mb-1 flex items-baseline justify-between gap-2">
            <span class="truncate text-sm font-semibold">{{ row.name }}</span>
            <span class="text-xs font-semibold whitespace-nowrap text-muted tabular-nums">
              {{ row.count }} <span class="font-normal">({{ formatShare(row.share) }})</span>
            </span>
          </div>
          <UProgress :model-value="row.count" :max="max" size="md" />
        </div>
      </div>
    </div>
    <UEmpty v-else :title="t('stats.byPuzzle.empty')" icon="i-mdi-cube-outline" variant="naked" class="min-h-40" />
  </StatsSection>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'
import { solvesByPuzzle } from '~/utils/statsDashboard'

const props = defineProps<{
  solves: Solve[]
}>()

const { t, n } = useI18n()
const apiGetPuzzle = useApiGetPuzzle()

type Row = {
  puzzle: string
  count: number
  share: number
  name: string
}
const componentId = useId()

const puzzleIds = computed(() => [...new Set(solvesByPuzzle(props.solves).map((entry) => entry.puzzle))])
const puzzlesNamesKey = computed(() => {
  return componentId + puzzleIds.value.join("-")
})
const { data: puzzleNames } = useAsyncData(puzzlesNamesKey, async () => {
  const puzzleNames: Record<string, string> = {}
  await Promise.all(puzzleIds.value.map(async (id) => {
    const puzzle = await apiGetPuzzle.$fetch(id)
    puzzleNames[id] = puzzle.name
  }))
  return puzzleNames
}, {
  default: () => ({} as Record<string, string>)
})

const rows = computed<Row[]>(() =>
  solvesByPuzzle(props.solves).map((entry) => ({
    ...entry,
    name: puzzleNames.value[entry.puzzle] ?? entry.puzzle,
  })),
)

const max = computed(() => Math.max(1, ...rows.value.map((r) => r.count)))

function formatShare(share: number): string {
  return n(share, { style: 'percent', maximumFractionDigits: 1 })
}
</script>
