<template>
  <StatsSection :title="t('stats.calendar.title')">
    <template #actions>
      <div class="flex items-center gap-1.5 text-xs text-muted">
        <span>{{ t('stats.calendar.less') }}</span>
        <span v-for="l in 5" :key="l" class="size-3 rounded-sm" :style="{ background: levelColor(l - 1) }" />
        <span>{{ t('stats.calendar.more') }}</span>
      </div>
    </template>

    <div class="overflow-x-auto pb-1">
      <div class="min-w-max">
        <div class="mb-1.5 grid h-4 auto-cols-[15px] grid-flow-col">
          <span v-for="m in monthLabels" :key="m.index" class="row-start-1 text-[0.7rem] whitespace-nowrap text-muted"
            :style="{ gridColumnStart: m.index + 1 }">{{ m.label }}</span>
        </div>
        <div class="flex gap-[3px]">
          <div v-for="(week, wi) in grid" :key="wi" class="flex flex-col gap-[3px]">
            <span v-for="(day, di) in week" :key="di" class="size-3 rounded-sm"
              :style="day.count >= 0 ? { background: levelColor(level(day.count)) } : {}"
              :title="day.count >= 0 ? `${formatDay(day.date)}: ${day.count}` : ''" />
          </div>
        </div>
      </div>
    </div>
  </StatsSection>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'
import { practiceCalendar } from '~/utils/statsDashboard'

const props = defineProps<{
  solves: Solve[]
}>()

const { t, locale } = useI18n()

const grid = computed(() => practiceCalendar(props.solves, 53))

const maxCount = computed(() => {
  let m = 1
  for (const week of grid.value) for (const d of week) if (d.count > m) m = d.count
  return m
})

function level(count: number): number {
  if (count <= 0) return 0
  const ratio = count / maxCount.value
  if (ratio > 0.75) return 4
  if (ratio > 0.5) return 3
  if (ratio > 0.25) return 2
  return 1
}

function levelColor(lvl: number): string {
  if (lvl === 0) return 'var(--ui-bg-accented)'
  const share = [0, 30, 50, 72, 100][lvl]
  return `color-mix(in srgb, var(--ui-primary) ${share}%, transparent)`
}

const monthFormatter = computed(() => new Intl.DateTimeFormat(locale.value, { month: 'short' }))
const dayFormatter = computed(() => new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium' }))

function formatDay(ts: number): string {
  return dayFormatter.value.format(ts)
}

// One label per week-column where the month changes (matches GitHub).
const monthLabels = computed(() => {
  const labels: { index: number, label: string }[] = []
  let lastMonth = -1
  grid.value.forEach((week, i) => {
    const firstReal = week.find((d) => d.count >= 0) ?? week[0]!
    const month = new Date(firstReal.date).getMonth()
    if (month !== lastMonth) {
      labels.push({ index: i, label: monthFormatter.value.format(firstReal.date) })
      lastMonth = month
    }
  })
  return labels
})
</script>
