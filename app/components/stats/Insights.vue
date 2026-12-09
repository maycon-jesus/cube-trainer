<template>
  <StatsSection :title="t('insights.title')" :description="t('insights.description')"
    icon="i-mdi-lightbulb-on-outline" glow>
    <div v-if="cards.length" class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <div v-for="card in cards" :key="card.key" class="flex gap-3 rounded-lg bg-elevated/50 p-3.5 ring ring-default">
        <span class="inline-flex size-9 shrink-0 items-center justify-center rounded-lg" :class="toneClass[card.tone]">
          <UIcon :name="card.icon" class="size-5" />
        </span>
        <div class="min-w-0">
          <div class="text-sm font-semibold text-highlighted">{{ card.title }}</div>
          <p class="mt-0.5 text-xs/5 text-muted">{{ card.description }}</p>
        </div>
      </div>
    </div>
    <UEmpty v-else icon="i-mdi-lightbulb-outline" variant="naked" class="min-h-32" :title="t('insights.emptyTitle')"
      :description="t('insights.emptyDescription', { count: remaining }, remaining)" />
  </StatsSection>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'
import type { Insight } from '~/utils/stats'

const props = defineProps<{
  solves: Solve[]
}>()

const { t } = useI18n({ useScope: 'local' })
const { formatPercent, weekday, formatShortDate } = useStatsFormat()

type Tone = 'positive' | 'negative' | 'warning' | 'neutral'

const toneClass: Record<Tone, string> = {
  positive: 'bg-success/15 text-success',
  negative: 'bg-error/15 text-error',
  warning: 'bg-warning/15 text-warning',
  neutral: 'bg-primary/15 text-primary',
}

type Card = { key: string, icon: string, tone: Tone, title: string, description: string }

const pct = (share: number) => formatPercent(Math.abs(share))

function toCard(insight: Insight): Card {
  const key = insight.kind
  switch (insight.kind) {
    case 'newPb':
      return {
        key, icon: 'i-mdi-trophy', tone: 'positive',
        title: t('insights.newPb.title'),
        description: t('insights.newPb.description', {
          time: formatMs(insight.ms), date: formatShortDate(insight.at), delta: formatMs(insight.delta),
        }),
      }
    case 'ao5Record':
      return {
        key, icon: 'i-mdi-trophy-award', tone: 'positive',
        title: t('insights.ao5Record.title'),
        description: t('insights.ao5Record.description', { time: formatMs(insight.ms) }),
      }
    case 'nearAo5Record':
      return {
        key, icon: 'i-mdi-target-arrow', tone: 'warning',
        title: t('insights.nearAo5Record.title'),
        description: t('insights.nearAo5Record.description', {
          current: formatMs(insight.current), best: formatMs(insight.best), gap: formatMs(insight.current - insight.best),
        }),
      }
    case 'trend': {
      const params = { size: insight.size, time: formatMs(insight.recent), pct: pct(insight.delta) }
      if (insight.delta <= -0.01) {
        return { key, icon: 'i-mdi-trending-down', tone: 'positive', title: t('insights.trend.faster.title'), description: t('insights.trend.faster.description', params) }
      }
      if (insight.delta >= 0.01) {
        return { key, icon: 'i-mdi-trending-up', tone: 'warning', title: t('insights.trend.slower.title'), description: t('insights.trend.slower.description', params) }
      }
      return { key, icon: 'i-mdi-trending-neutral', tone: 'neutral', title: t('insights.trend.stable.title'), description: t('insights.trend.stable.description', params) }
    }
    case 'warmUp':
      return {
        key, icon: 'i-mdi-thermometer-chevron-up', tone: 'neutral',
        title: t('insights.warmUp.title'),
        description: t('insights.warmUp.description', {
          n: insight.firstN, pct: pct(insight.delta), first: formatMs(insight.first), rest: formatMs(insight.rest),
        }),
      }
    case 'consistency':
      return {
        key, icon: 'i-mdi-target', tone: insight.level === 'low' ? 'warning' : insight.level === 'moderate' ? 'neutral' : 'positive',
        title: t(`consistency.levels.${insight.level}`),
        description: t(`insights.consistency.${insight.level}`, { cv: formatPercent(insight.cv) }),
      }
    case 'bestPeriod':
      return {
        key, icon: 'i-mdi-clock-star-four-points-outline', tone: 'neutral',
        title: t('insights.bestPeriod.title', { period: t(`rhythm.periods.${insight.period}`) }),
        description: t('insights.bestPeriod.description', { time: formatMs(insight.avg), pct: pct(insight.boost) }),
      }
    case 'bestWeekday':
      return {
        key, icon: 'i-mdi-calendar-star', tone: 'neutral',
        title: t('insights.bestWeekday.title', { day: weekday(insight.day) }),
        description: t('insights.bestWeekday.description', { time: formatMs(insight.avg), pct: pct(insight.boost) }),
      }
    case 'penalties':
      return {
        key, icon: 'i-mdi-alert-circle-outline', tone: 'negative',
        title: t('insights.penalties.title'),
        description: t('insights.penalties.description', { pct: pct(insight.rate), dnf: pct(insight.dnfRate) }),
      }
  }
}

const remaining = computed(() => Math.max(1, INSIGHTS_MIN_SOLVES - props.solves.length))

const cards = computed(() => buildInsights(props.solves).map(toCard))
</script>

<i18n src="./Insights.i18n.json"></i18n>
