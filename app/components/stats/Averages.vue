<template>
  <StatsSection :title="t('averages.title')" :description="t('averages.description')" icon="i-mdi-format-list-numbered">
    <table class="w-full text-sm">
      <thead>
        <tr class="text-xs text-muted">
          <th class="pb-2 text-start font-medium" />
          <th class="pb-2 text-end font-medium">{{ t('averages.current') }}</th>
          <th class="pb-2 text-end font-medium">{{ t('averages.best') }}</th>
          <th class="pb-2 text-end font-medium">{{ t('averages.gap') }}</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-default">
        <tr v-for="row in rows" :key="row.label" :class="{ 'opacity-50': row.locked }">
          <td class="py-2.5 font-semibold text-primary">{{ row.label }}</td>
          <template v-if="!row.locked">
            <td class="py-2.5 text-end font-mono tabular-nums text-highlighted">{{ formatMs(row.current) }}</td>
            <td class="py-2.5 text-end font-mono tabular-nums text-success">
              <UTooltip :text="row.bestAt ? formatLongDate(row.bestAt) : undefined" :disabled="!row.bestAt">
                <span>{{ formatMs(row.best) }}</span>
              </UTooltip>
            </td>
            <td class="py-2.5 text-end">
              <UIcon v-if="row.isRecord" name="i-mdi-trophy" class="size-4 text-warning" />
              <span v-else-if="row.gap !== null" class="font-mono text-xs tabular-nums text-muted">
                {{ formatDeltaMs(row.gap) }}
              </span>
              <span v-else class="text-muted">—</span>
            </td>
          </template>
          <td v-else colspan="3" class="py-2.5 text-end text-xs text-muted">
            {{ t('averages.locked', { count: row.missing }, row.missing) }}
          </td>
        </tr>
      </tbody>
    </table>
  </StatsSection>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'

const props = defineProps<{
  solves: Solve[]
}>()

const { t } = useI18n({ useScope: 'local' })
const { formatDeltaMs, formatLongDate } = useStatsFormat()

const SIZES = [5, 12, 50, 100, 1000]

type Row = {
  label: string
  current: number | null
  best: number | null
  bestAt: number | null
  gap: number | null
  isRecord: boolean
  locked: boolean
  missing: number
}

const rows = computed<Row[]>(() => {
  const count = props.solves.length
  const newest = [...props.solves].sort((a, b) => b.createdAt - a.createdAt)[0]
  const single = bestOf(props.solves)
  const singleRow: Row = {
    label: t('averages.single'),
    current: newest ? effectiveMs(newest) : null,
    best: single,
    bestAt: personalBestJourney(props.solves).at(-1)?.createdAt ?? null,
    gap: null,
    isRecord: newest !== undefined && single !== null && effectiveMs(newest) === single,
    locked: count === 0,
    missing: 1,
  }

  const averages = averageStats(props.solves, SIZES).map<Row>((stat) => {
    const finiteCurrent = stat.current !== null && isFinite(stat.current)
    return {
      label: `ao${stat.n}`,
      current: stat.current,
      best: stat.best,
      bestAt: stat.bestAt,
      gap: finiteCurrent && stat.best !== null ? stat.current! - stat.best : null,
      isRecord: finiteCurrent && stat.best !== null && stat.current! <= stat.best,
      locked: count < stat.n,
      missing: stat.n - count,
    }
  })

  // Show every unlocked size plus the next one to aim for.
  const firstLocked = averages.findIndex((row) => row.locked)
  const visible = firstLocked === -1 ? averages : averages.slice(0, firstLocked + 1)
  return [singleRow, ...visible]
})
</script>

<i18n src="./Averages.i18n.json"></i18n>
