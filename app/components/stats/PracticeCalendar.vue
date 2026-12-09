<template>
  <StatsSection :title="t('calendar.title')" :description="summaryText" icon="i-mdi-calendar-month-outline">
    <template #actions>
      <div class="flex items-center gap-1.5 text-xs text-muted">
        <span>{{ t('calendar.less') }}</span>
        <span v-for="l in 5" :key="l" class="size-3 rounded-sm" :style="{ background: levelColor(l - 1) }" />
        <span>{{ t('calendar.more') }}</span>
      </div>
    </template>

    <div ref="scroller" class="overflow-x-auto pb-1">
      <div class="flex min-w-max gap-2">
        <!-- Weekday labels (Mon / Wed / Fri, like GitHub). -->
        <div class="mt-5.5 flex flex-col gap-[3px] text-[0.65rem] text-muted">
          <span v-for="d in 7" :key="d" class="h-3 leading-3">{{ d % 2 === 0 ? weekday(d - 1, 'short') : '' }}</span>
        </div>
        <div>
          <div class="mb-1.5 grid h-4 auto-cols-[15px] grid-flow-col">
            <span v-for="m in monthLabels" :key="m.index"
              class="row-start-1 text-[0.7rem] whitespace-nowrap text-muted" :style="{ gridColumnStart: m.index + 1 }">
              {{ m.label }}
            </span>
          </div>
          <div class="flex gap-[3px]">
            <div v-for="(week, wi) in grid" :key="wi" class="flex flex-col gap-[3px]">
              <span v-for="(day, di) in week" :key="di" class="size-3 rounded-sm"
                :class="{ 'ring-1 ring-primary': day.date === today }"
                :style="day.count >= 0 ? { background: levelColor(level(day.count)) } : {}"
                :title="day.count >= 0 ? t('calendar.dayTooltip', { date: formatDay(day.date), count: day.count }, day.count) : ''" />
            </div>
          </div>
        </div>
      </div>
    </div>
  </StatsSection>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'

const props = defineProps<{
  solves: Solve[]
}>()

const { t, locale } = useI18n({ useScope: 'local' })
const { weekday } = useStatsFormat()

const grid = computed(() => practiceCalendar(props.solves, 53))
const today = startOfDay(Date.now())

const yearSummary = computed(() => {
  let active = 0
  let total = 0
  let busiest = 0
  for (const week of grid.value) {
    for (const d of week) {
      if (d.count > 0) active++
      if (d.count > 0) total += d.count
      busiest = Math.max(busiest, d.count)
    }
  }
  return { active, total, busiest }
})

const summaryText = computed(() => t('calendar.summary', {
  solves: yearSummary.value.total.toLocaleString(),
  days: yearSummary.value.active,
  busiest: yearSummary.value.busiest,
}))

function level(count: number): number {
  if (count <= 0) return 0
  const ratio = count / Math.max(1, yearSummary.value.busiest)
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

// On narrow screens start scrolled to the most recent weeks.
const scroller = useTemplateRef<HTMLElement>('scroller')
onMounted(() => {
  if (scroller.value) scroller.value.scrollLeft = scroller.value.scrollWidth
})
</script>

<i18n src="./PracticeCalendar.i18n.json"></i18n>
