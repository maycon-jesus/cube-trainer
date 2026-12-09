<template>
  <div class="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
    <StatsKpiTile v-for="tile in tiles" :key="tile.label" v-bind="tile" />
  </div>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'

/**
 * Activity headline across every puzzle. Only volume and habit metrics live
 * here: times from different puzzles (or cases) don't mix into a mean.
 */
const props = defineProps<{
  solves: Solve[]
  variant: 'solves' | 'training'
  /** Real total when only the newest solves were loaded. */
  total?: number | null
}>()

const { t } = useI18n({ useScope: 'local' })
const { formatDuration, formatLongDate, formatPercent } = useStatsFormat()

const summary = computed(() => summarize(props.solves))
const streaks = computed(() => practiceStreaks(props.solves))
const week = computed(() => timeSpent(props.solves, 'week'))
const puzzles = computed(() => new Set(props.solves.map((s) => s.puzzleId)).size)
const cases = computed(() => new Set(props.solves.map((s) => s.trainingAlgorithmId).filter(Boolean)).size)

const tiles = computed(() => {
  const s = summary.value
  const training = props.variant === 'training'
  const w = week.value
  const weekShare = w.deltaShare
  return [
    {
      icon: training ? 'i-mdi-school-outline' : 'i-mdi-cube-outline',
      color: 'secondary' as const,
      label: t(training ? 'overview.trainingSolves' : 'overview.solves'),
      value: (props.total ?? s.count).toLocaleString(),
      hint: props.total && props.total > s.count
        ? t('overview.analysed', { count: s.count.toLocaleString() })
        : s.firstAt ? t('kpi.since', { date: formatLongDate(s.firstAt) }) : undefined,
    },
    training
      ? {
          icon: 'i-mdi-shape-outline',
          color: 'primary' as const,
          label: t('overview.casesPracticed'),
          value: cases.value.toLocaleString(),
          hint: t('overview.acrossPuzzles', { count: puzzles.value }, puzzles.value),
        }
      : {
          icon: 'i-mdi-puzzle-outline',
          color: 'primary' as const,
          label: t('overview.puzzles'),
          value: puzzles.value,
          hint: t('overview.puzzlesHint'),
        },
    {
      icon: 'i-mdi-timer-sand',
      color: 'success' as const,
      label: t(training ? 'overview.timeTraining' : 'kpi.timeSolving'),
      value: formatDuration(s.totalMs),
      hint: s.count ? t('overview.perSolve', { time: formatMs(s.totalMs / s.count) }) : undefined,
    },
    {
      icon: 'i-mdi-calendar-week',
      color: 'info' as const,
      label: t('overview.thisWeek'),
      value: w.solves.toLocaleString(),
      hint: weekShare !== null
        ? t('overview.weekDelta', { value: `${weekShare >= 0 ? '+' : '−'}${formatPercent(Math.abs(weekShare), 0)}` })
        : formatDuration(w.ms),
    },
    {
      icon: 'i-mdi-fire',
      color: 'error' as const,
      label: t('kpi.streak'),
      value: t('kpi.days', { count: streaks.value.current }, streaks.value.current),
      hint: t('overview.longestStreak', { count: streaks.value.longest }, streaks.value.longest),
    },
    {
      icon: 'i-mdi-calendar-check-outline',
      color: 'warning' as const,
      label: t('overview.activeDays'),
      value: streaks.value.activeDays,
      hint: streaks.value.activeDays
        ? t('overview.perActiveDay', { count: Math.round(s.count / streaks.value.activeDays) })
        : undefined,
    },
  ]
})
</script>

<i18n src="./OverviewKpis.i18n.json"></i18n>
