<template>
  <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
    <StatsKpiTile v-for="tile in tiles" :key="tile.label" :icon="tile.icon" :value="tile.value" :label="tile.label"
      :color="tile.color" />
  </div>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'
import { daysPracticed, practiceDayStreak, personalBest } from '~/utils/statsDashboard'

const props = defineProps<{
  solves: Solve[]
}>()

const { t } = useI18n()

const tiles = computed(() => [
  { icon: 'i-mdi-star-outline', value: props.solves.length, label: t('stats.kpi.totalSolves'), color: 'secondary' as const },
  { icon: 'i-mdi-trophy-outline', value: formatMs(personalBest(props.solves)), label: t('stats.kpi.personalBest'), color: 'warning' as const },
  { icon: 'i-mdi-fire', value: practiceDayStreak(props.solves), label: t('stats.kpi.currentStreak'), color: 'primary' as const },
  { icon: 'i-mdi-calendar-check-outline', value: daysPracticed(props.solves), label: t('stats.kpi.daysPracticed'), color: 'success' as const },
])
</script>
