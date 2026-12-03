<template>
  <StatsSection :title="t('stats.timeSpent.title')" glow>
    <template #actions>
      <UTabs v-model="range" :items="ranges" :content="false" size="xs" />
    </template>

    <div class="grid items-center gap-4 md:grid-cols-3">
      <div class="rounded-lg border-t-2 border-primary bg-elevated/50 p-4">
        <div class="text-4xl font-bold text-primary tabular-nums">{{ formatDuration(stat.ms) }}</div>
        <div class="mt-1 text-xs font-semibold tracking-widest text-muted uppercase">
          {{ t(`stats.timeSpent.subtitle.${stat.range}`) }}
        </div>
        <UBadge v-if="delta" :label="delta.text" :icon="delta.icon" :color="delta.color" variant="subtle"
          class="mt-2.5 tabular-nums" />
      </div>

      <div class="grid grid-cols-2 gap-3 sm:grid-cols-4 md:col-span-2">
        <div v-for="item in items" :key="item.label" class="rounded-lg bg-elevated/50 px-3 py-3.5 text-center">
          <div class="text-xl font-bold tabular-nums">{{ item.value }}</div>
          <div class="mt-1 text-[0.68rem] font-semibold tracking-wider text-muted uppercase">{{ item.label }}</div>
        </div>
      </div>
    </div>
  </StatsSection>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'
import { timeSpent, type TimeRange } from '~/utils/statsDashboard'

const props = defineProps<{
  solves: Solve[]
}>()

const { t, n } = useI18n()

const range = ref<TimeRange>('today')

const ranges = computed(() => [
  { label: t('stats.timeSpent.ranges.today'), value: 'today' },
  { label: t('stats.timeSpent.ranges.week'), value: 'week' },
  { label: t('stats.timeSpent.ranges.month'), value: 'month' },
  { label: t('stats.timeSpent.ranges.year'), value: 'year' },
])

const stat = computed(() => timeSpent(props.solves, range.value))

function formatDuration(ms: number | null): string {
  if (ms === null) return '—'
  const { hours, minutes, seconds } = splitDuration(ms)
  const h = t('stats.timeSpent.units.hour')
  const min = t('stats.timeSpent.units.minute')
  const s = t('stats.timeSpent.units.second')
  if (hours > 0) return `${hours}${h} ${minutes}${min}`
  if (minutes > 0) return `${minutes}${min} ${seconds}${s}`
  return `${seconds}${s}`
}

const items = computed(() => [
  { value: stat.value.solves, label: t('stats.timeSpent.solves') },
  { value: formatMs(stat.value.avgMs), label: t('stats.timeSpent.perSolve') },
  { value: stat.value.activeDays, label: t('stats.timeSpent.activeDays') },
  { value: formatDuration(stat.value.avgPerActiveDayMs), label: t('stats.timeSpent.perDay') },
])

const delta = computed(() => {
  const share = stat.value.deltaShare
  if (share === null) return null
  const text = t('stats.timeSpent.delta', {
    value: n(Math.abs(share), { style: 'percent', maximumFractionDigits: 0 }),
  })
  if (share > 0) return { color: 'success' as const, icon: 'i-mdi-trending-up', text: `+${text}` }
  if (share < 0) return { color: 'warning' as const, icon: 'i-mdi-trending-down', text: `-${text}` }
  return { color: 'neutral' as const, icon: 'i-mdi-trending-neutral', text }
})
</script>
