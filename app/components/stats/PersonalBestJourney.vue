<template>
  <StatsSection :title="t('pbJourney.title')" :description="summary" icon="i-mdi-trophy-variant-outline">
    <div class="grid gap-4 md:grid-cols-3">
      <div class="md:col-span-2">
        <UChart v-if="data.length > 1" type="area" :data="data" index="date" curve="step"
          :categories="[{ key: 'ms', label: t('pbJourney.single'), color: 'var(--ui-warning)' }]" :height="240"
          :format="formatMs" :aria-label="t('pbJourney.title')" />
        <UEmpty v-else :title="t('common.notEnoughData')" icon="i-mdi-chart-areaspline" variant="naked"
          class="min-h-40" />
      </div>

      <div v-if="list.length" class="flex max-h-60 flex-col gap-2 overflow-y-auto pe-1">
        <div v-for="(item, i) in list" :key="item.createdAt"
          class="flex items-center gap-3 rounded-lg bg-elevated/50 px-3 py-2.5 ring ring-default">
          <span class="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-inverted"
            :class="i === 0 ? 'bg-warning' : 'bg-primary'">{{ list.length - i }}</span>
          <div class="min-w-0 flex-1">
            <div class="font-mono font-bold tabular-nums">{{ formatMs(item.ms) }}</div>
            <div class="text-xs text-muted">{{ formatLongDate(item.createdAt) }}</div>
          </div>
          <span v-if="item.delta > 0" class="font-mono text-sm font-semibold text-success tabular-nums">
            {{ formatDeltaMs(-item.delta) }}
          </span>
        </div>
      </div>
      <UEmpty v-else :title="t('common.notEnoughData')" icon="i-mdi-trophy-outline" variant="naked"
        class="min-h-40" />
    </div>
  </StatsSection>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'

const props = defineProps<{
  solves: Solve[]
}>()

const { t } = useI18n({ useScope: 'local' })
const { formatLongDate, formatDeltaMs, formatPercent } = useStatsFormat()

const milestones = computed(() => personalBestJourney(props.solves))
// Newest (and therefore best) first.
const list = computed(() => [...milestones.value].reverse())

const data = computed(() => milestones.value.map((m) => ({ date: formatLongDate(m.createdAt), ms: m.ms })))

const summary = computed(() => {
  const first = milestones.value[0]
  const last = milestones.value.at(-1)
  if (!first || !last || first === last) return undefined
  return t('pbJourney.summary', {
    count: milestones.value.length,
    from: formatMs(first.ms),
    to: formatMs(last.ms),
    pct: formatPercent((first.ms - last.ms) / first.ms),
  })
})
</script>

<i18n src="./PersonalBestJourney.i18n.json"></i18n>
