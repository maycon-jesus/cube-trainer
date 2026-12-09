<template>
  <StatsSection :title="t('subX.title')" :description="t('subX.description')" icon="i-mdi-flag-checkered">
    <template #actions>
      <div class="flex items-center gap-1.5 text-xs text-muted">
        <span>{{ t('subX.sub') }}</span>
        <UInputNumber v-model="threshold" :min="1" :step="1" size="xs" class="w-24" />
        <span>s</span>
        <UTooltip v-if="edited && suggested !== null && suggested !== threshold"
          :text="t('subX.useSuggested', { value: suggested })">
          <UButton icon="i-mdi-auto-fix" size="xs" color="neutral" variant="ghost" :aria-label="t('subX.useSuggested', { value: suggested })"
            @click="resetToSuggested" />
        </UTooltip>
      </div>
    </template>

    <div class="flex h-full flex-col gap-4">
      <div>
        <div class="mb-1.5 flex items-baseline justify-between gap-2">
          <span class="font-mono text-3xl font-bold tabular-nums text-highlighted">{{ formatPercent(stats.rate) }}</span>
          <span class="text-xs text-muted tabular-nums">
            {{ t('subX.hits', { hits: stats.hits.toLocaleString(), total: solves.length.toLocaleString() }) }}
          </span>
        </div>
        <UProgress :model-value="stats.rate * 100" :max="100" size="md" :color="stats.rate >= 0.5 ? 'success' : 'primary'" />
      </div>

      <div class="grid grid-cols-3 gap-2">
        <div v-for="item in items" :key="item.label" class="rounded-lg border-t-2 bg-elevated/50 px-2 py-3 text-center"
          :class="item.class">
          <div class="text-2xl font-bold tabular-nums">{{ item.value }}</div>
          <div class="mt-0.5 text-xs text-muted">{{ item.label }}</div>
        </div>
      </div>

      <p class="mt-auto rounded-lg bg-elevated/50 px-3 py-2 text-xs text-muted">{{ message }}</p>
    </div>
  </StatsSection>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'

const props = defineProps<{
  solves: Solve[]
}>()

const { t } = useI18n({ useScope: 'local' })
const { formatPercent } = useStatsFormat()

const suggested = computed(() => suggestedSubX(props.solves))

/** Target picked by the user; null follows the suggestion as filters change. */
const userTarget = ref<number | null>(null)
const edited = computed(() => userTarget.value !== null)

const threshold = computed<number>({
  get: () => userTarget.value ?? suggested.value ?? 15,
  set: (value) => {
    userTarget.value = value === suggested.value ? null : value
  },
})

function resetToSuggested() {
  userTarget.value = null
}

const stats = computed(() => subXStats(props.solves, (Number(threshold.value) || 0) * 1000))

const items = computed(() => [
  { value: stats.value.current, label: t('subX.current'), class: 'border-secondary text-secondary' },
  { value: stats.value.best, label: t('subX.best'), class: 'border-warning text-warning' },
  { value: stats.value.days, label: t('subX.days'), class: 'border-success text-success' },
])

const message = computed(() => {
  const rate = stats.value.rate
  const params = { value: threshold.value }
  if (rate >= 0.9) return t('subX.messages.mastered', params)
  if (rate >= 0.5) return t('subX.messages.consistent', params)
  if (rate > 0) return t('subX.messages.progress', params)
  return t('subX.messages.none', params)
})
</script>

<i18n src="./SubXGoal.i18n.json"></i18n>
