<template>
  <section class="flex flex-col gap-4" :aria-label="t('overview.title')">
    <div>
      <h2 class="text-lg font-bold text-highlighted">{{ t('overview.title') }}</h2>
      <p class="text-sm text-muted">{{ t(`overview.description.${variant}`) }}</p>
    </div>

    <StatsOverviewKpis :solves="solves" :variant="variant" :total="total" />

    <div class="grid gap-4 xl:grid-cols-3">
      <StatsTimeSpent :solves="solves" />
      <StatsPracticeCalendar :solves="solves" class="min-w-0 xl:col-span-2" />
    </div>

    <StatsSolvesByPuzzle :solves="solves" :variant="variant" :selected="selected" @select="emit('select', $event)" />
  </section>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'

defineProps<{
  solves: Solve[]
  variant: 'solves' | 'training'
  selected?: string
  total?: number | null
}>()

const emit = defineEmits<{
  select: [puzzleId: string]
}>()

const { t } = useI18n({ useScope: 'local' })
</script>

<i18n src="./Overview.i18n.json"></i18n>
