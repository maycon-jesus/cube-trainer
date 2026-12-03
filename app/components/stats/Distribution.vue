<template>
  <StatsSection :title="t('stats.distribution.title')">
    <UChart v-if="data.length" type="bar" :data="data" index="range" :categories="[{ key: 'count', label: t('stats.distribution.title') }]"
      :height="240" :y-axis="false" :grid="false" :format="(v: number) => String(v)" />
    <UEmpty v-else :title="t('stats.distribution.empty')" icon="i-mdi-chart-bar" variant="naked" class="min-h-56" />
  </StatsSection>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'
import { distribution } from '~/utils/statsDashboard'

const props = defineProps<{
  solves: Solve[]
}>()

const { t } = useI18n()

const data = computed(() => distribution(props.solves, 12).map((b) => ({
  range: `${formatMs(b.start)}–${formatMs(b.end)}`,
  count: b.count,
})))
</script>
