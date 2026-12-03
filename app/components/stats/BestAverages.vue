<template>
  <StatsSection :title="t('stats.bestAverages.title')">
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <div v-for="stat in stats" :key="stat.n" class="rounded-lg bg-elevated/50 p-3 text-center ring ring-default">
        <div class="mb-1.5 text-sm font-bold text-primary">{{ t(`statLabels.ao${stat.n}`) }}</div>
        <div class="text-lg font-semibold tabular-nums">{{ formatMs(stat.current) }}</div>
        <div class="mt-2 flex items-center justify-center gap-1.5 border-t border-default pt-1.5 text-xs">
          <span class="text-muted">{{ t('statLabels.best') }}</span>
          <span class="font-semibold text-success tabular-nums">{{ formatMs(stat.best) }}</span>
        </div>
      </div>
    </div>
  </StatsSection>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'
import { averageStat } from '~/utils/statsDashboard'

const props = defineProps<{
  solves: Solve[]
}>()

const { t } = useI18n()

const stats = computed(() => [5, 12, 50, 100].map((n) => averageStat(props.solves, n)))
</script>
