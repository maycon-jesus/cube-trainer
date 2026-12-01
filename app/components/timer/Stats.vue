<template>
  <CustomCard :title="t('timer.stats.title')" :subtitle="t('timer.stats.solvesCount', { count: props.solves.length })">
    <div class="grid grid-cols-2 gap-2">
      <div v-for="tile in tiles" :key="tile.label" class="rounded-lg px-3 py-2 ring"
        :class="tile.accent ? 'bg-primary/10 ring-primary/25 text-primary' : 'bg-elevated/50 ring-default'">
        <div class="text-[0.68rem] uppercase tracking-widest" :class="tile.accent ? '' : 'text-muted'">
          {{ tile.label }}
        </div>
        <div class="text-2xl font-bold tabular-nums">{{ formatMs(tile.value) }}</div>
      </div>
    </div>
  </CustomCard>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves';

const { t } = useI18n()

const props = defineProps<{
  solves: Solve[]
}>()

const tiles = computed(() => [
  { label: t('statLabels.best'), value: bestOf(props.solves), accent: true },
  { label: t('statLabels.mean'), value: meanOf(props.solves) },
  { label: t('statLabels.ao5'), value: averageOf(props.solves, 5) },
  { label: t('statLabels.ao12'), value: averageOf(props.solves, 12) },
])
</script>
