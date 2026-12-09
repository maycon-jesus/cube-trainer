<template>
  <div class="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
    <StatsKpiTile v-for="tile in tiles" :key="tile.label" v-bind="tile" />
  </div>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'
import type { CaseStat } from '~/utils/stats'

/** Headline for one puzzle's training solves. */
const props = defineProps<{
  solves: Solve[]
  cases: CaseStat[]
  /** Cases available in the puzzle's training sets (null while loading). */
  totalCases: number | null
}>()

const { t } = useI18n({ useScope: 'local' })
const { formatDuration, formatPercent, formatLongDate, formatShortDate } = useStatsFormat()

const summary = computed(() => summarize(props.solves))

const tiles = computed(() => {
  const s = summary.value
  const practiced = props.cases.length
  const total = props.totalCases
  const withTrend = props.cases.filter((c) => c.improvement !== null)
  const improving = withTrend.filter((c) => c.improvement! <= -0.02).length
  const lastAt = s.lastAt
  return [
    {
      icon: 'i-mdi-school-outline',
      color: 'secondary' as const,
      label: t('training.kpi.solves'),
      value: s.count.toLocaleString(),
      hint: practiced ? t('training.kpi.perCase', { count: Math.round(s.count / practiced) }) : undefined,
    },
    {
      icon: 'i-mdi-shape-outline',
      color: 'primary' as const,
      label: t('training.kpi.coverage'),
      value: total ? `${practiced}/${total}` : String(practiced),
      hint: total ? t('training.kpi.coverageHint', { pct: formatPercent(practiced / total, 0) }) : undefined,
    },
    {
      icon: 'i-mdi-trending-down',
      color: 'success' as const,
      label: t('training.kpi.improving'),
      value: withTrend.length ? `${improving}/${withTrend.length}` : '—',
      hint: t('training.kpi.improvingHint'),
    },
    {
      icon: 'i-mdi-check-decagram-outline',
      color: 'warning' as const,
      label: t('training.kpi.solid'),
      value: props.cases.filter((c) => c.count >= 12).length,
      hint: t('training.kpi.solidHint'),
    },
    {
      icon: 'i-mdi-timer-sand',
      color: 'info' as const,
      label: t('overview.timeTraining'),
      value: formatDuration(s.totalMs),
      hint: s.dnfCount ? t('training.kpi.dnfHint', { pct: formatPercent(s.dnfRate) }) : t('kpi.noPenalties'),
    },
    {
      icon: 'i-mdi-history',
      color: 'error' as const,
      label: t('training.kpi.lastSession'),
      value: lastAt ? formatShortDate(lastAt) : '—',
      hint: s.firstAt ? t('kpi.since', { date: formatLongDate(s.firstAt) }) : undefined,
    },
  ]
})
</script>

<i18n src="./TrainingKpis.i18n.json"></i18n>
