<template>
  <StatsSection :title="t('timeSpent.title')" :description="t(`timeSpent.subtitle.${stat.range}`)"
    icon="i-mdi-timer-outline">
    <template #actions>
      <UTabs v-model="range" :items="ranges" :content="false" size="xs" />
    </template>

    <div class="flex flex-col gap-4">
      <div class="flex flex-wrap items-center gap-3">
        <span class="font-mono text-4xl font-bold text-primary tabular-nums">{{ formatDuration(stat.ms) }}</span>
        <UBadge v-if="delta" :label="delta.text" :icon="delta.icon" :color="delta.color" variant="subtle"
          class="tabular-nums" />
      </div>

      <div class="grid grid-cols-2 gap-2">
        <div v-for="item in items" :key="item.label" class="rounded-lg bg-elevated/50 px-3 py-2.5">
          <div class="text-xs text-muted">{{ item.label }}</div>
          <div class="font-mono text-lg font-semibold tabular-nums text-highlighted">{{ item.value }}</div>
        </div>
      </div>
    </div>
  </StatsSection>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'
import type { TimeRange } from '~/utils/stats'

const props = defineProps<{
  solves: Solve[]
}>()

const { t } = useI18n({ useScope: 'local' })
const { formatDuration, formatPercent } = useStatsFormat()

const range = ref<TimeRange>('week')

const ranges = computed(() => (['today', 'week', 'month', 'year'] as const).map((value) => ({
  label: t(`timeSpent.ranges.${value}`),
  value,
})))

const stat = computed(() => timeSpent(props.solves, range.value))

const items = computed(() => [
  { value: stat.value.solves.toLocaleString(), label: t('timeSpent.solves') },
  { value: formatMs(stat.value.avgMs), label: t('timeSpent.perSolve') },
  { value: stat.value.activeDays, label: t('timeSpent.activeDays') },
  { value: formatDuration(stat.value.avgPerActiveDayMs), label: t('timeSpent.perDay') },
])

const delta = computed(() => {
  const share = stat.value.deltaShare
  if (share === null) return null
  const text = t('timeSpent.delta', { value: formatPercent(Math.abs(share), 0) })
  if (share > 0) return { color: 'success' as const, icon: 'i-mdi-trending-up', text: `+${text}` }
  if (share < 0) return { color: 'warning' as const, icon: 'i-mdi-trending-down', text: `−${text}` }
  return { color: 'neutral' as const, icon: 'i-mdi-trending-neutral', text }
})
</script>

<i18n src="./TimeSpent.i18n.json"></i18n>
