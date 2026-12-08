<template>
  <div class="group flex min-w-0 flex-col rounded-lg px-3 py-2 ring transition" :class="[
    CUSTOM_STAT_TILE_CLASSES[stat.color],
    interactive ? 'cursor-pointer hover:ring-2 focus-visible:outline-2 focus-visible:outline-primary' : '',
  ]" :role="interactive ? 'button' : undefined" :tabindex="interactive ? 0 : undefined"
    @click="interactive && $emit('click')" @keydown.enter.self="interactive && $emit('click')" @keydown.space.self.prevent="interactive && $emit('click')">
    <div class="flex items-start justify-between gap-1">
      <div class="min-w-0 truncate text-[0.68rem] font-semibold uppercase tracking-widest" :title="label">
        {{ label }}
      </div>
      <slot name="actions" />
    </div>
    <div class="font-mono text-2xl font-bold tabular-nums">{{ formatCustomStatResult(result) }}</div>
    <div class="truncate text-[0.68rem] text-muted">{{ caption }}</div>
  </div>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'
import type { CustomStat, CustomStatMethod } from '~/utils/customStats'

const props = defineProps<{
  stat: CustomStat
  solves: Solve[]
  /** Makes the tile focusable/clickable (edit mode). */
  interactive?: boolean
}>()

defineEmits<{
  (e: 'click'): void
}>()

const { t } = useI18n()

const result = computed(() => computeCustomStat(props.stat, props.solves))

/** Timer format without trailing `.00`: `10`, `9.50`, `1:40`, `1:40.50`. */
function formatThreshold(ms: number): string {
  return formatMs(ms).replace(/\.00$/, '')
}

/** `ao5` for WCA averages, `mo5` for plain means. */
function averageCode(size: number, method: CustomStatMethod): string {
  return `${method === 'wca' ? 'ao' : 'mo'}${size}`
}

const autoLabel = computed(() => {
  const stat = props.stat
  switch (stat.kind) {
    case 'single':
      return t(`label.single.${stat.extreme}`)
    case 'average':
      if (stat.size === null) return t(`label.averageAll.${stat.method}`)
      return t(`label.average.${stat.pick}`, { code: averageCode(stat.size, stat.method) })
    case 'rollingAverage':
      return t(`label.rolling.${stat.extreme}`, { code: averageCode(stat.size, stat.method) })
    case 'stdDev':
      return t('label.stdDev')
    case 'subX':
      return t('label.subX', { time: formatThreshold(stat.thresholdMs) })
    case 'penaltyRate':
      return t(`label.penaltyRate.${stat.penalty === '+2' ? 'plus2' : stat.penalty}`)
    case 'count':
      return t('label.count')
  }
})

const label = computed(() => props.stat.label?.trim() || autoLabel.value)

const caption = computed(() => {
  const { scope, scopeCount } = props.stat
  if (scope === 'solves') return t('scope.solves', { n: scopeCount })
  if (scope === 'days') return scopeCount === 1 ? t('scope.today') : t('scope.days', { n: scopeCount })
  // The count stat already shows the total as its value.
  return props.stat.kind === 'count' ? t('scope.allTime') : t('scope.all', { n: result.value.count })
})
</script>

<i18n src="./StatTile.i18n.json"></i18n>
