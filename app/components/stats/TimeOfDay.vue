<template>
  <StatsSection :title="t('stats.timeOfDay.title')">
    <div class="grid gap-4 md:grid-cols-2">
      <UChart v-if="data.length > 1" :data="data" index="hour" :categories="[{ key: 'avg', label: t('stats.timeOfDay.title') }]"
        :height="230" :format="formatMs" curve="monotone" points />
      <UEmpty v-else :title="t('stats.common.notEnoughData')" icon="i-mdi-clock-outline" variant="naked"
        class="min-h-40" />

      <div class="flex flex-col justify-center gap-3">
        <div class="grid grid-cols-2 gap-3">
          <div class="rounded-lg bg-elevated/50 p-4 ring ring-default">
            <UIcon name="i-mdi-weather-night" class="mb-1 size-6 text-primary" />
            <div class="text-xs font-semibold tracking-wider text-muted uppercase">{{ t('stats.timeOfDay.bestTime') }}</div>
            <div class="text-xl font-bold">
              {{ tod.best ? t(`stats.timeOfDay.periods.${tod.best.key}`) : '—' }}
            </div>
          </div>
          <div class="rounded-lg bg-elevated/50 p-4 ring ring-default">
            <UIcon name="i-mdi-trending-up" class="mb-1 size-6 text-success" />
            <div class="text-xs font-semibold tracking-wider text-muted uppercase">{{ t('stats.timeOfDay.boost') }}</div>
            <div class="text-xl font-bold text-success">{{ boostText }}</div>
          </div>
        </div>
        <UAlert v-if="tod.best && tod.boost" color="primary" variant="subtle" icon="i-mdi-lightbulb-on-outline">
          <template #description>
            <i18n-t keypath="stats.timeOfDay.insight" tag="span" scope="global">
              <template #period><strong>{{ t(`stats.timeOfDay.periods.${tod.best.key}`) }}</strong></template>
              <template #time><strong>{{ formatMs(tod.best.avg) }}</strong></template>
              <template #boost><span class="font-semibold text-success">{{ boostText }}</span></template>
            </i18n-t>
          </template>
        </UAlert>
      </div>
    </div>
  </StatsSection>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'
import { timeOfDay } from '~/utils/statsDashboard'

const props = defineProps<{
  solves: Solve[]
}>()

const { t } = useI18n()

const tod = computed(() => timeOfDay(props.solves))

const data = computed(() =>
  tod.value.hours
    .filter((h) => h.avg !== null)
    .map((h) => ({ hour: `${h.hour.toString().padStart(2, '0')}:00`, avg: h.avg as number })),
)

const boostText = computed(() =>
  tod.value.boost !== null ? `+${(tod.value.boost * 100).toFixed(1)}%` : '—',
)
</script>
