<template>
  <StatsSection :title="t('insights.title')" :description="t('training.insights.description')"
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
    <UEmpty v-else icon="i-mdi-lightbulb-outline" variant="naked" class="min-h-32"
      :title="t('insights.emptyTitle')" :description="t('training.insights.empty')" />
  </StatsSection>
</template>

<script setup lang="ts">
import type { CaseStat, TrainingInsight } from '~/utils/stats'

const props = defineProps<{
  cases: CaseStat[]
  algorithms: TrainingSetAlgorithm[]
}>()

const { t } = useI18n({ useScope: 'local' })
const { formatPercent } = useStatsFormat()

type Tone = 'positive' | 'negative' | 'warning' | 'neutral'
const toneClass: Record<Tone, string> = {
  positive: 'bg-success/15 text-success',
  negative: 'bg-error/15 text-error',
  warning: 'bg-warning/15 text-warning',
  neutral: 'bg-primary/15 text-primary',
}
type Card = { key: string, icon: string, tone: Tone, title: string, description: string }

const names = computed(() => new Map(props.algorithms.map((a) => [a.id, a.name])))

/** `A, B and 3 more`, in the user's language. */
function nameList(ids: string[], max = 3): string {
  const shown = ids.slice(0, max).map((id) => names.value.get(id) ?? id)
  const rest = ids.length - shown.length
  return rest > 0 ? t('training.insights.andMore', { list: shown.join(', '), count: rest }) : shown.join(', ')
}

function toCard(insight: TrainingInsight): Card {
  const key = insight.kind
  switch (insight.kind) {
    case 'focusCases':
      return {
        key, icon: 'i-mdi-target-arrow', tone: 'warning',
        title: t('training.insights.focusCases.title'),
        description: t('training.insights.focusCases.description', { list: nameList(insight.ids) }),
      }
    case 'mostImproved':
      return {
        key, icon: 'i-mdi-rocket-launch-outline', tone: 'positive',
        title: t('training.insights.mostImproved.title', { name: names.value.get(insight.id) ?? insight.id }),
        description: t('training.insights.mostImproved.description', { pct: formatPercent(Math.abs(insight.improvement), 0) }),
      }
    case 'improvingShare':
      return {
        key, icon: 'i-mdi-trending-down', tone: insight.improving * 2 >= insight.total ? 'positive' : 'neutral',
        title: t('training.insights.improvingShare.title', { improving: insight.improving, total: insight.total }),
        description: t('training.insights.improvingShare.description'),
      }
    case 'stale':
      return {
        key, icon: 'i-mdi-history', tone: 'neutral',
        title: t('training.insights.stale.title', { count: insight.ids.length }, insight.ids.length),
        description: t('training.insights.stale.description', { list: nameList(insight.ids) }),
      }
    case 'lowPractice':
      return {
        key, icon: 'i-mdi-sprout-outline', tone: 'neutral',
        title: t('training.insights.lowPractice.title', { count: insight.ids.length }, insight.ids.length),
        description: t('training.insights.lowPractice.description', { list: nameList(insight.ids) }),
      }
    case 'penalties':
      return {
        key, icon: 'i-mdi-alert-circle-outline', tone: 'negative',
        title: t('insights.penalties.title'),
        description: t('training.insights.penalties', { pct: formatPercent(insight.rate) }),
      }
  }
}

const cards = computed<Card[]>(() => {
  const list = buildTrainingInsights(props.cases).map(toCard)
  // Cases from the catalog that were never trained: a natural next step.
  const practiced = new Set(props.cases.map((c) => c.id))
  const untouched = props.algorithms.filter((a) => !practiced.has(a.id))
  if (untouched.length && props.cases.length) {
    list.push({
      key: 'unpracticed', icon: 'i-mdi-plus-circle-outline', tone: 'neutral',
      title: t('training.insights.unpracticed.title', { count: untouched.length }, untouched.length),
      description: t('training.insights.unpracticed.description', { list: nameList(untouched.map((a) => a.id)) }),
    })
  }
  return list
})
</script>

<i18n src="./TrainingInsights.i18n.json"></i18n>
