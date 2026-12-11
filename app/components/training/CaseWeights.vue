<template>
  <UCollapsible v-model:open="open">
    <UButton :label="t('toggle')" icon="i-mdi-chart-bar" trailing-icon="i-mdi-chevron-down" color="neutral"
      variant="link" size="sm" class="group px-0"
      :ui="{ trailingIcon: 'transition-transform group-data-[state=open]:rotate-180' }" />
    <template #content>
      <p class="pb-2 text-xs text-muted">{{ t('hint') }}</p>
      <ul class="flex max-h-80 flex-col gap-1.5 overflow-y-auto pr-1">
        <li v-for="row in rows" :key="row.id" class="flex items-center gap-2 text-sm"
          :class="{ 'font-medium': row.current }">
          <img v-if="row.imageUrl" :src="row.imageUrl" :alt="row.name" class="size-6 shrink-0 object-contain">
          <div class="flex min-w-0 flex-1 flex-col gap-0.5">
            <div class="flex items-center gap-1.5">
              <span class="truncate">{{ row.name }}</span>
              <UBadge v-if="row.box !== null" :label="t('box', { box: row.box })" color="neutral" variant="subtle"
                size="sm" />
              <UBadge v-if="row.current" :label="t('current')" variant="subtle" size="sm" />
            </div>
            <div class="h-1.5 w-full overflow-hidden rounded-full bg-elevated">
              <div class="h-full rounded-full bg-primary transition-[width]" :style="{ width: `${row.bar * 100}%` }" />
            </div>
          </div>
          <UTooltip :text="t('weight', { weight: formatWeight(row.weight) })">
            <span class="w-12 shrink-0 text-right tabular-nums text-highlighted">{{ formatChance(row.chance) }}</span>
          </UTooltip>
        </li>
      </ul>
    </template>
  </UCollapsible>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'
import { leitnerBox, caseChances, type TrainingSelectionMode } from '~/utils/trainingSelection'

const props = defineProps<{
  cases: TrainingSetAlgorithm[]
  /** Training solves, newest first. */
  solves: Solve[]
  mode: TrainingSelectionMode
  /** Case on screen now (highlighted). */
  currentId?: string
}>()

const { t, locale } = useI18n()

const open = ref(false)

const rows = computed(() => {
  // Only computed while open: it reads every solve of the set.
  if (!open.value) return []
  const { weights, chances } = caseChances(props.cases, props.solves, props.mode)
  const maxChance = Math.max(...chances.values(), 0)
  return props.cases
    .map((c) => {
      const chance = chances.get(c.id) ?? 0
      return {
        id: c.id,
        name: c.name,
        imageUrl: c.imageUrl,
        weight: weights.get(c.id) ?? 0,
        chance,
        bar: maxChance > 0 ? chance / maxChance : 0,
        current: c.id === props.currentId,
        box: props.mode === 'leitner'
          ? leitnerBox(props.solves.filter((s) => s.trainingAlgorithmId === c.id))
          : null,
      }
    })
    .sort((a, b) => b.chance - a.chance)
})

function formatChance(chance: number) {
  return new Intl.NumberFormat(locale.value, {
    style: 'percent',
    maximumFractionDigits: chance > 0 && chance < 0.1 ? 1 : 0,
  }).format(chance)
}

function formatWeight(weight: number) {
  return new Intl.NumberFormat(locale.value, { maximumFractionDigits: 2 }).format(weight)
}
</script>

<i18n lang="json">
{
  "en": {
    "toggle": "Case chances",
    "hint": "Share of each case in the draw, from the selection mode weights.",
    "current": "current",
    "box": "Box {box}",
    "weight": "Weight: {weight}"
  },
  "pt": {
    "toggle": "Chances dos casos",
    "hint": "Chance de cada caso no sorteio, pelos pesos do modo de seleção.",
    "current": "atual",
    "box": "Caixa {box}",
    "weight": "Peso: {weight}"
  },
  "es": {
    "toggle": "Probabilidad de los casos",
    "hint": "Probabilidad de cada caso en el sorteo, según los pesos del modo de selección.",
    "current": "actual",
    "box": "Caja {box}",
    "weight": "Peso: {weight}"
  },
  "zh": {
    "toggle": "案例概率",
    "hint": "根据选择模式的权重，每个案例被抽中的概率。",
    "current": "当前",
    "box": "第 {box} 盒",
    "weight": "权重：{weight}"
  }
}
</i18n>
