<template>
  <StatsSection :title="t('training.pace.title')" :description="t('training.pace.description')"
    icon="i-mdi-chart-timeline-variant">
    <div v-if="data.length > 1" class="flex flex-col gap-3">
      <UChart :data="data" index="week" :categories="[{ key: 'delta', label: t('training.pace.series') }]"
        :height="240" :format="formatSigned" curve="monotone" points :aria-label="t('training.pace.title')" />
      <p class="text-xs text-muted">{{ t('training.pace.explain') }}</p>
    </div>
    <UEmpty v-else :title="t('common.notEnoughData')" :description="t('training.pace.empty')"
      icon="i-mdi-chart-line" variant="naked" class="min-h-56" />
  </StatsSection>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'
import type { CaseStat } from '~/utils/stats'

const props = defineProps<{
  solves: Solve[]
  cases: CaseStat[]
}>()

const { t } = useI18n({ useScope: 'local' })
const { formatShortDate, formatPercent } = useStatsFormat()

function formatSigned(value: number): string {
  const sign = value > 0 ? '+' : value < 0 ? '−' : ''
  return `${sign}${formatPercent(Math.abs(value), 0)}`
}

const data = computed(() => relativePace(props.solves, props.cases)
  .slice(-26)
  .map((p) => ({ week: formatShortDate(p.week), delta: p.delta })))
</script>

<i18n src="./TrainingPace.i18n.json"></i18n>
