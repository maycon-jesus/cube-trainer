<template>
  <StatsSection :title="t('stats.pbJourney.title')">
    <div class="grid gap-4 md:grid-cols-3">
      <div class="md:col-span-2">
        <UChart v-if="data.length > 1" type="area" :data="data" index="date"
          :categories="[{ key: 'ms', label: t('stats.pbJourney.title') }]" :height="240" :format="formatMs" />
        <UEmpty v-else :title="t('stats.common.notEnoughData')" icon="i-mdi-chart-areaspline" variant="naked"
          class="min-h-40" />
      </div>

      <div v-if="list.length" class="flex max-h-60 flex-col gap-2 overflow-y-auto">
        <div v-for="(item, i) in list" :key="item.createdAt"
          class="flex items-center gap-3 rounded-lg bg-elevated/50 px-3 py-2.5 ring ring-default">
          <span class="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-inverted"
            :class="i === 0 ? 'bg-warning' : 'bg-primary'">{{ i + 1 }}</span>
          <div class="min-w-0 flex-1">
            <div class="font-mono font-bold tabular-nums">{{ formatMs(item.ms) }}</div>
            <div class="text-xs text-muted">{{ formatDate(item.createdAt) }}</div>
          </div>
          <span v-if="item.delta > 0" class="text-sm font-semibold text-success tabular-nums">
            -{{ formatDelta(item.delta) }}
          </span>
        </div>
      </div>
      <UEmpty v-else :title="t('stats.common.notEnoughData')" icon="i-mdi-trophy-outline" variant="naked"
        class="min-h-40" />
    </div>
  </StatsSection>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'
import { personalBestJourney } from '~/utils/statsDashboard'

const props = defineProps<{
  solves: Solve[]
}>()

const { t, locale } = useI18n()

const milestones = computed(() => personalBestJourney(props.solves))
// Newest (and therefore best) first.
const list = computed(() => [...milestones.value].reverse())

const dateFormatter = computed(
  () => new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short', year: 'numeric' }),
)

function formatDate(ts: number): string {
  return dateFormatter.value.format(ts)
}

const data = computed(() => milestones.value.map((m) => ({ date: formatDate(m.createdAt), ms: m.ms })))

function formatDelta(ms: number): string {
  return `${(ms / 1000).toFixed(2)}s`
}
</script>
