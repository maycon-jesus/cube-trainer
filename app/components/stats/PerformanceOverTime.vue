<template>
  <StatsSection :title="t('stats.performance.title')">
    <template #actions>
      <UTabs v-model="period" :items="periods" :content="false" size="xs" />
    </template>

    <UChart v-if="data.length > 1" :data="data" index="date" :categories="[{ key: 'ms', label: t('stats.performance.title') }]"
      :height="280" :format="formatMs" points />
    <UEmpty v-else :title="t('stats.common.notEnoughData')" icon="i-mdi-chart-line" variant="naked" class="min-h-40" />
  </StatsSection>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'
import { performanceOverTime, type Period } from '~/utils/statsDashboard'

const props = defineProps<{
  solves: Solve[]
}>()

const { t, locale } = useI18n()

const period = ref<Period>('week')

const periods = computed(() => [
  { label: t('stats.performance.week'), value: 'week' },
  { label: t('stats.performance.month'), value: 'month' },
  { label: t('stats.performance.year'), value: 'year' },
  { label: t('stats.performance.all'), value: 'all' },
])

const dateFormatter = computed(
  () => new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
)

const data = computed(() => performanceOverTime(props.solves, period.value)
  .map((p) => ({ date: dateFormatter.value.format(p.createdAt), ms: p.ms })))
</script>
