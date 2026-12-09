<template>
  <StatsSection :title="t('rhythm.title')" :description="t('rhythm.description')" icon="i-mdi-clock-outline">
    <template #actions>
      <UTabs v-model="view" :items="views" :content="false" size="xs" />
    </template>

    <div class="grid gap-4 lg:grid-cols-5">
      <div class="lg:col-span-3">
        <UChart v-if="data.length > 1" type="bar" :data="data" index="label"
          :categories="[{ key: 'avg', label: t('rhythm.average') }]" :height="240" :format="formatMs"
          :aria-label="t('rhythm.title')" />
        <UEmpty v-else :title="t('common.notEnoughData')" icon="i-mdi-clock-outline" variant="naked"
          class="min-h-56" />
      </div>

      <div class="flex flex-col gap-2 lg:col-span-2">
        <div v-for="row in periodRows" :key="row.key"
          class="flex items-center gap-3 rounded-lg px-3 py-2 ring ring-default"
          :class="row.isBest ? 'bg-success/10 ring-success/40' : 'bg-elevated/50'">
          <UIcon :name="row.icon" class="size-5 shrink-0" :class="row.isBest ? 'text-success' : 'text-muted'" />
          <div class="min-w-0 flex-1">
            <div class="text-sm font-medium">{{ row.label }}</div>
            <div class="text-xs text-muted">{{ t('rhythm.solves', { count: row.count }, row.count) }}</div>
          </div>
          <span class="font-mono text-sm font-semibold tabular-nums">{{ formatMs(row.avg) }}</span>
        </div>

        <div v-if="rhythm.weekday.best" class="mt-1 flex items-center gap-2 text-xs text-muted">
          <UIcon name="i-mdi-calendar-star" class="size-4 text-primary" />
          <span>
            {{ t('rhythm.bestWeekday', { day: weekday(rhythm.weekday.best.key), time: formatMs(rhythm.weekday.best.avg) }) }}
          </span>
        </div>
      </div>
    </div>
  </StatsSection>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'
import type { DayPeriodKey } from '~/utils/stats'

const props = defineProps<{
  solves: Solve[]
}>()

const { t } = useI18n({ useScope: 'local' })
const { weekday } = useStatsFormat()

const view = ref<'hour' | 'weekday'>('hour')

const views = computed(() => [
  { label: t('rhythm.views.hour'), value: 'hour' },
  { label: t('rhythm.views.weekday'), value: 'weekday' },
])

const rhythm = computed(() => practiceRhythm(props.solves))

const data = computed(() => {
  if (view.value === 'hour') {
    return rhythm.value.hours
      .filter((h) => h.avg !== null)
      .map((h) => ({ label: `${h.key.toString().padStart(2, '0')}h`, avg: h.avg! }))
  }
  // Start the week on Monday, as most people read it.
  return [1, 2, 3, 4, 5, 6, 0]
    .map((d) => rhythm.value.weekdays[d]!)
    .filter((d) => d.avg !== null)
    .map((d) => ({ label: weekday(d.key, 'short'), avg: d.avg! }))
})

const PERIOD_ICONS: Record<DayPeriodKey, string> = {
  night: 'i-mdi-weather-night',
  morning: 'i-mdi-weather-sunset-up',
  afternoon: 'i-mdi-white-balance-sunny',
  evening: 'i-mdi-weather-sunset-down',
}

const periodRows = computed(() => rhythm.value.periods.map((p) => ({
  key: p.key,
  label: t(`rhythm.periods.${p.key}`),
  icon: PERIOD_ICONS[p.key],
  avg: p.avg,
  count: p.count,
  isBest: rhythm.value.period.best?.key === p.key && rhythm.value.period.worst !== null,
})))
</script>

<i18n src="./Rhythm.i18n.json"></i18n>
