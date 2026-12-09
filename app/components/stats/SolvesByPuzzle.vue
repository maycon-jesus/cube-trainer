<template>
  <StatsSection :title="t('byPuzzle.title')" :description="t('byPuzzle.description')" icon="i-mdi-puzzle-outline">
    <div v-if="rows.length" class="flex flex-col gap-1">
      <button v-for="row in rows" :key="row.puzzle" type="button"
        class="flex items-center gap-3 rounded-lg px-2 py-2 text-start transition-colors hover:bg-elevated/60 focus-visible:outline-2 focus-visible:outline-primary"
        :class="{ 'bg-primary/10 ring ring-primary/30': row.puzzle === selected }" @click="emit('select', row.puzzle)">
        <IconPuzzle :puzzle-id="row.puzzle" class="size-7 shrink-0" />
        <div class="min-w-0 flex-1">
          <div class="mb-1 flex items-baseline justify-between gap-2">
            <span class="truncate text-sm font-semibold">{{ row.name }}</span>
            <span class="text-xs font-semibold whitespace-nowrap text-muted tabular-nums">
              {{ row.count.toLocaleString() }} <span class="font-normal">({{ formatPercent(row.share) }})</span>
            </span>
          </div>
          <UProgress :model-value="row.count" :max="max" size="sm" />
          <div class="mt-1 flex flex-wrap gap-x-3 text-xs text-muted tabular-nums">
            <template v-if="variant === 'training'">
              <span>{{ t('byPuzzle.cases', { count: row.cases }, row.cases) }}</span>
            </template>
            <template v-else>
              <span>{{ t('byPuzzle.mean') }} <span class="font-mono text-default">{{ formatMs(row.mean) }}</span></span>
              <span>{{ t('byPuzzle.best') }} <span class="font-mono text-success">{{ formatMs(row.best) }}</span></span>
            </template>
            <span>{{ t('byPuzzle.lastPracticed', { date: formatShortDate(row.lastAt) }) }}</span>
          </div>
        </div>
        <UIcon name="i-mdi-chevron-right" class="size-4 shrink-0 text-dimmed" />
      </button>
    </div>
    <UEmpty v-else :title="t('byPuzzle.empty')" icon="i-mdi-cube-outline" variant="naked" class="min-h-40" />
  </StatsSection>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'

const props = defineProps<{
  solves: Solve[]
  variant: 'solves' | 'training'
  /** Puzzle currently open in the puzzle section, highlighted here. */
  selected?: string
}>()

const emit = defineEmits<{
  select: [puzzleId: string]
}>()

const { t } = useI18n({ useScope: 'local' })
const { formatPercent, formatShortDate } = useStatsFormat()
const { data: puzzles } = useApiGetPuzzles().useAsyncData()

const names = computed(() => new Map((puzzles.value ?? []).map((p) => [p.id, p.name])))

const rows = computed(() => {
  const extra = new Map<string, { cases: Set<string>, lastAt: number }>()
  for (const solve of props.solves) {
    const entry = extra.get(solve.puzzleId) ?? { cases: new Set<string>(), lastAt: 0 }
    if (solve.trainingAlgorithmId) entry.cases.add(solve.trainingAlgorithmId)
    entry.lastAt = Math.max(entry.lastAt, solve.createdAt)
    extra.set(solve.puzzleId, entry)
  }
  return solvesByPuzzle(props.solves).map((entry) => ({
    ...entry,
    name: names.value.get(entry.puzzle) ?? entry.puzzle,
    cases: extra.get(entry.puzzle)?.cases.size ?? 0,
    lastAt: extra.get(entry.puzzle)?.lastAt ?? 0,
  }))
})

const max = computed(() => Math.max(1, ...rows.value.map((r) => r.count)))
</script>

<i18n src="./SolvesByPuzzle.i18n.json"></i18n>
