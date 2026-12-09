<template>
  <div class="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
    <StatsKpiTile v-for="tile in tiles" :key="tile.label" v-bind="tile" />
  </div>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'

/** Performance headline for a single puzzle's normal solves. */
const props = defineProps<{
  solves: Solve[]
}>()

const { t } = useI18n({ useScope: 'local' })
const { formatPercent, formatLongDate } = useStatsFormat()

const summary = computed(() => summarize(props.solves))
const pbAt = computed(() => personalBestJourney(props.solves).at(-1)?.createdAt ?? null)
const averages = computed(() => averageStats(props.solves, [5, 12]))

function currentHint(current: number | null): string | undefined {
  return current !== null ? t('kpi.currentHint', { time: formatMs(current) }) : undefined
}

const tiles = computed(() => {
  const s = summary.value
  const [ao5, ao12] = averages.value
  const level = s.cv !== null ? consistencyLevel(s.cv) : null
  return [
    {
      icon: 'i-mdi-trophy-outline',
      color: 'warning' as const,
      label: t('kpi.personalBest'),
      value: formatMs(s.best),
      hint: pbAt.value ? formatLongDate(pbAt.value) : undefined,
    },
    {
      icon: 'i-mdi-numeric-5-box-outline',
      color: 'primary' as const,
      label: t('kpi.bestAo5'),
      value: formatMs(ao5!.best),
      hint: currentHint(ao5!.current),
    },
    {
      icon: 'i-mdi-numeric-10-box-outline',
      color: 'secondary' as const,
      label: t('kpi.bestAo12'),
      value: formatMs(ao12!.best),
      hint: currentHint(ao12!.current),
    },
    {
      icon: 'i-mdi-sigma',
      color: 'success' as const,
      label: t('kpi.mean'),
      value: formatMs(s.mean),
      hint: s.median !== null ? t('kpi.medianHint', { time: formatMs(s.median) }) : undefined,
    },
    {
      icon: 'i-mdi-target',
      color: 'info' as const,
      label: t('kpi.consistency'),
      value: s.stdDev !== null ? `±${formatMs(s.stdDev)}` : '—',
      hint: level ? `${t(`consistency.levels.${level}`)} · CV ${formatPercent(s.cv)}` : undefined,
    },
    {
      icon: 'i-mdi-cube-outline',
      color: 'error' as const,
      label: t('kpi.solves'),
      value: s.count.toLocaleString(),
      hint: s.dnfCount || s.plus2Count
        ? t('kpi.penaltiesHint', { dnf: s.dnfCount, plus2: s.plus2Count })
        : t('kpi.noPenalties'),
    },
  ]
})
</script>

<i18n src="./KpiRow.i18n.json"></i18n>
