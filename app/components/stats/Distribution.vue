<template>
  <StatsSection :title="t('distribution.title')" :description="t('distribution.description')"
    icon="i-mdi-chart-bell-curve">
    <div v-if="data.length" class="flex flex-col gap-4">
      <UChart type="bar" :data="data" index="range" :categories="[{ key: 'count', label: t('distribution.solves') }]"
        :height="220" :y-axis="false" :grid="false" :format="(v: number) => String(v)"
        :aria-label="t('distribution.title')" />

      <div class="grid grid-cols-3 gap-2 text-center">
        <div v-for="item in percentiles" :key="item.label" class="rounded-lg bg-elevated/50 px-2 py-2">
          <div class="text-xs text-muted">{{ item.label }}</div>
          <div class="font-mono font-semibold tabular-nums text-highlighted">{{ item.value }}</div>
        </div>
      </div>
      <p class="text-xs text-muted">
        {{ t('distribution.iqr', { low: formatMs(summary.p25), high: formatMs(summary.p75) }) }}
      </p>
    </div>
    <UEmpty v-else :title="t('distribution.empty')" icon="i-mdi-chart-bar" variant="naked" class="min-h-56" />
  </StatsSection>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'

const props = defineProps<{
  solves: Solve[]
}>()

const { t } = useI18n({ useScope: 'local' })

const summary = computed(() => summarize(props.solves))

const data = computed(() => distribution(props.solves).map((b) => ({
  range: `${formatMs(b.start)}–${formatMs(b.end)}`,
  count: b.count,
})))

const percentiles = computed(() => [
  { label: t('distribution.fastest'), value: formatMs(summary.value.best) },
  { label: t('distribution.median'), value: formatMs(summary.value.median) },
  { label: t('distribution.slowest'), value: formatMs(summary.value.worst) },
])
</script>

<i18n src="./Distribution.i18n.json"></i18n>
