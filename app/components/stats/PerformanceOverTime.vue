<template>
  <StatsSection :title="t('performance.title')" :description="t('performance.description')"
    icon="i-mdi-chart-timeline-variant">
    <template #actions>
      <UTabs v-model="period" :items="periods" :content="false" size="xs" />
    </template>

    <div v-if="points.length > 1" class="flex flex-col gap-4">
      <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div v-for="item in highlights" :key="item.label" class="rounded-lg bg-elevated/50 px-3 py-2">
          <div class="text-xs text-muted">{{ item.label }}</div>
          <div class="flex items-baseline gap-1.5">
            <span class="font-mono text-base font-semibold tabular-nums text-highlighted">{{ item.value }}</span>
            <span v-if="item.badge" class="text-xs font-semibold tabular-nums" :class="item.badge.class">
              {{ item.badge.text }}
            </span>
          </div>
        </div>
      </div>

      <UChart :data="data" index="label" :categories="categories" :height="300" :format="formatMs" curve="monotone"
        :x-axis="false" :aria-label="t('performance.title')" />
    </div>
    <UEmpty v-else :title="t('common.notEnoughData')" :description="t('performance.empty')"
      icon="i-mdi-chart-line" variant="naked" class="min-h-64" />
  </StatsSection>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'
import type { Period } from '~/utils/stats'

const props = defineProps<{
  solves: Solve[]
}>()

const { t } = useI18n({ useScope: 'local' })
const { formatShortDate, formatPercent } = useStatsFormat()

/** Above this many solves the chart shows an evenly spaced sample. */
const MAX_POINTS = 400

const period = ref<Period>('month')

const periods = computed(() => (['week', 'month', 'year', 'all'] as const).map((value) => ({
  label: t(`performance.periods.${value}`),
  value,
})))

const categories = computed(() => [
  { key: 'ms', label: t('performance.single'), color: 'var(--ui-border-accented)' },
  { key: 'ao12', label: 'ao12', color: 'var(--ui-primary)' },
  { key: 'ao50', label: 'ao50', color: 'var(--ui-secondary)' },
])

const points = computed(() => progressSeries(props.solves, period.value))

const data = computed(() => {
  const all = points.value
  const stride = Math.ceil(all.length / MAX_POINTS)
  const sampled = stride > 1 ? all.filter((_, i) => i % stride === 0 || i === all.length - 1) : all
  return sampled.map((p) => ({
    label: `${formatShortDate(p.createdAt)} · #${p.index}`,
    ms: p.ms ?? undefined,
    ao12: p.ao12 ?? undefined,
    ao50: p.ao50 ?? undefined,
  }))
})

const highlights = computed(() => {
  const all = points.value
  const singles = all.map((p) => p.ms).filter((v): v is number => v !== null)
  const ao12s = all.map((p) => p.ao12).filter((v): v is number => v !== null)
  const first = ao12s[0]
  const last = ao12s.at(-1)

  let badge: { text: string, class: string } | undefined
  if (first !== undefined && last !== undefined && ao12s.length > 1) {
    const change = (last - first) / first
    badge = {
      text: `${change <= 0 ? '↓' : '↑'} ${formatPercent(Math.abs(change))}`,
      class: change <= 0 ? 'text-success' : 'text-warning',
    }
  }

  return [
    { label: t('performance.solves'), value: all.length.toLocaleString() },
    { label: t('performance.bestSingle'), value: formatMs(minOf(singles)) },
    { label: t('performance.bestAo12'), value: formatMs(minOf(ao12s)) },
    { label: t('performance.currentAo12'), value: formatMs(last ?? null), badge },
  ]
})
</script>

<i18n src="./PerformanceOverTime.i18n.json"></i18n>
