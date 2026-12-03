<template>
  <StatsSection :title="t('stats.streak.title')" glow>
    <template #actions>
      <div class="flex items-center gap-1 text-xs text-muted">
        <span>{{ t('stats.streak.sub') }}</span>
        <UInputNumber v-model="threshold" :min="1" size="xs" class="w-20" />
        <span>s</span>
      </div>
    </template>

    <div class="grid grid-cols-3 gap-3">
      <div v-for="item in items" :key="item.label" class="rounded-lg border-t-2 bg-elevated/50 px-3 py-4 text-center"
        :class="item.class">
        <div class="text-3xl font-bold tabular-nums">{{ item.value }}</div>
        <div class="mt-1 text-xs font-semibold tracking-widest text-muted uppercase">{{ item.label }}</div>
      </div>
    </div>
  </StatsSection>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'
import { subStreak } from '~/utils/statsDashboard'

const props = defineProps<{
  solves: Solve[]
}>()

const { t } = useI18n()

const threshold = ref(15)

const streak = computed(() => subStreak(props.solves, (Number(threshold.value) || 0) * 1000))

const items = computed(() => [
  { value: streak.value.current, label: t('stats.streak.current'), class: 'border-secondary text-secondary' },
  { value: streak.value.best, label: t('stats.streak.best'), class: 'border-warning text-warning' },
  { value: streak.value.days, label: t('stats.streak.days'), class: 'border-success text-success' },
])
</script>
