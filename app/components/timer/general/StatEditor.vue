<template>
  <UModal v-model:open="model" :title="isNew ? t('titleAdd') : t('titleEdit')" :ui="{ footer: 'justify-between' }">
    <template #body>
      <div class="flex flex-col gap-5">
        <!-- Type -->
        <UFormField :label="t('section.type')" :help="t(`kind.${draft.kind}.description`)">
          <USelectMenu :model-value="draft.kind" :items="kindGroups" value-key="value" :icon="currentKindIcon"
            :filter-fields="['label', 'description']" :search-input="{ placeholder: t('searchType') }"
            class="w-full" @update:model-value="changeKind" />
        </UFormField>

        <!-- Kind-specific options -->
        <section v-if="!KINDS_WITHOUT_OPTIONS.includes(draft.kind)" class="flex flex-col gap-3">
          <h3 class="text-xs font-semibold uppercase tracking-widest text-muted">{{ t('section.options') }}</h3>

          <template v-if="draft.kind === 'single'">
            <UTabs v-model="draft.extreme" :items="extremeItems" :content="false" size="sm" />
          </template>

          <template v-else-if="draft.kind === 'average'">
            <UFormField :label="t('field.solves')" :help="draft.size === null ? t('field.solvesAllHelp') : undefined">
              <div class="flex flex-wrap items-center gap-2">
                <UTabs v-model="averageSizeMode" :items="sizeModeItems" :content="false" size="sm" class="flex-1" />
                <UInputNumber v-if="draft.size !== null" v-model="draft.size" :min="1" :max="1000" size="sm"
                  class="w-28" />
              </div>
            </UFormField>
            <UFormField v-if="draft.size !== null" :label="t('field.pick')">
              <UTabs v-model="draft.pick" :items="pickItems" :content="false" size="sm" />
            </UFormField>
            <UFormField :label="t('field.method')" :help="t(`methodHelp.${draft.method}`)">
              <UTabs v-model="draft.method" :items="methodItems" :content="false" size="sm" />
            </UFormField>
          </template>

          <template v-else-if="draft.kind === 'rollingAverage'">
            <UTabs v-model="draft.extreme" :items="extremeItems" :content="false" size="sm" />
            <UFormField :label="t('field.size')">
              <UInputNumber v-model="draft.size" :min="2" :max="1000" size="sm" class="w-28" />
            </UFormField>
            <UFormField :label="t('field.method')" :help="t(`methodHelp.${draft.method}`)">
              <UTabs v-model="draft.method" :items="methodItems" :content="false" size="sm" />
            </UFormField>
          </template>

          <template v-else-if="draft.kind === 'trend'">
            <UFormField :label="t('field.size')" :help="t('trendHelp', { n: draft.size })">
              <UInputNumber v-model="draft.size" :min="1" :max="500" size="sm" class="w-28" />
            </UFormField>
            <UFormField :label="t('field.method')" :help="t(`methodHelp.${draft.method}`)">
              <UTabs v-model="draft.method" :items="methodItems" :content="false" size="sm" />
            </UFormField>
          </template>

          <template v-else-if="draft.kind === 'percentile'">
            <UFormField :label="t('field.percentile')" :help="t('percentileHelp', { p: draft.percentile })">
              <UInputNumber v-model="draft.percentile" :min="1" :max="99" size="sm" class="w-28" />
            </UFormField>
          </template>

          <template v-else-if="draft.kind === 'subX' || draft.kind === 'subStreak'">
            <UTabs v-if="draft.kind === 'subStreak'" v-model="draft.which" :items="streakItems" :content="false"
              size="sm" />
            <UFormField :label="t('field.threshold')">
              <div class="flex items-center gap-2">
                <UInputNumber v-model="thresholdSeconds" :min="0.01" :step="0.5" :step-snapping="false"
                  :format-options="{ maximumFractionDigits: 2 }" size="sm" class="w-32" />
                <span class="text-sm text-muted">{{ t('seconds') }}</span>
              </div>
            </UFormField>
          </template>

          <template v-else-if="draft.kind === 'penaltyRate'">
            <UTabs v-model="draft.penalty" :items="penaltyItems" :content="false" size="sm" />
          </template>
        </section>

        <!-- Scope -->
        <section class="flex flex-col gap-2">
          <h3 class="text-xs font-semibold uppercase tracking-widest text-muted">{{ t('section.scope') }}</h3>
          <div class="flex flex-wrap items-center gap-2">
            <UTabs v-model="draft.scope" :items="scopeItems" :content="false" size="sm" class="flex-1" />
            <UInputNumber v-if="draft.scope !== 'all'" v-model="draft.scopeCount" :min="1"
              :max="draft.scope === 'days' ? 3650 : 1000" size="sm" class="w-28" />
          </div>
        </section>

        <!-- Appearance -->
        <section class="flex flex-col gap-3">
          <h3 class="text-xs font-semibold uppercase tracking-widest text-muted">{{ t('section.appearance') }}</h3>
          <div class="flex flex-wrap gap-2" role="radiogroup" :aria-label="t('field.color')">
            <button v-for="color in CUSTOM_STAT_COLORS" :key="color" type="button" role="radio"
              :aria-checked="draft.color === color" :aria-label="color" :title="color"
              class="size-7 rounded-full ring-offset-2 ring-offset-default transition hover:scale-110"
              :class="[CUSTOM_STAT_SWATCH_CLASSES[color], draft.color === color ? 'ring-2 ring-inverted' : '']"
              @click="draft.color = color" />
          </div>
          <UFormField :label="t('field.name')">
            <UInput v-model="draft.label" :placeholder="t('namePlaceholder')" class="w-full" />
          </UFormField>
        </section>

        <!-- Preview -->
        <section class="flex flex-col gap-2">
          <h3 class="text-xs font-semibold uppercase tracking-widest text-muted">{{ t('section.preview') }}</h3>
          <TimerGeneralStatTile :stat="draft" :solves="solves" class="sm:max-w-1/2" />
        </section>
      </div>
    </template>

    <template #footer>
      <UButton v-if="!isNew" :label="t('remove')" icon="i-mdi-delete-outline" color="error" variant="ghost"
        @click="emits('remove', draft.id); model = false" />
      <span v-else />
      <div class="flex gap-2">
        <UButton :label="t('cancel')" color="neutral" variant="ghost" @click="model = false" />
        <UButton :label="isNew ? t('add') : t('save')" @click="save()" />
      </div>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'
import type { CustomStat, CustomStatKind } from '~/utils/customStats'

const props = defineProps<{
  /** Stat being edited; omitted to create a new one. */
  stat?: CustomStat | null
  solves: Solve[]
}>()

const emits = defineEmits<{
  (e: 'save', stat: CustomStat): void
  (e: 'remove', id: string): void
}>()

const model = defineModel<boolean>('open')

const { t } = useI18n()

const isNew = computed(() => !props.stat)
const draft = ref<CustomStat>(createCustomStat('single'))

watch(model, (open) => {
  if (!open) return
  draft.value = props.stat ? structuredClone(toRaw(props.stat)) : createCustomStat('single', { color: 'neutral' })
})

/** Switches the stat type, keeping the scope, color and name already chosen. */
function changeKind(kind: CustomStatKind) {
  if (draft.value.kind === kind) return
  const { id, color, label, scope, scopeCount } = draft.value
  draft.value = createCustomStat(kind, { id, color, label, scope, scopeCount })
}

const KIND_ICONS: Record<CustomStatKind, string> = {
  single: 'i-mdi-trophy-outline',
  percentile: 'i-mdi-chart-bar',
  average: 'i-mdi-chart-line',
  rollingAverage: 'i-mdi-podium',
  trend: 'i-mdi-trending-down',
  stdDev: 'i-mdi-chart-bell-curve',
  cv: 'i-mdi-scale-balance',
  subX: 'i-mdi-timer-outline',
  subStreak: 'i-mdi-fire',
  penaltyRate: 'i-mdi-alert-circle-outline',
  count: 'i-mdi-counter',
  practiceTime: 'i-mdi-clock-outline',
}

/** Stat types grouped by what they measure, for the type dropdown. */
const KIND_GROUPS: { key: string, kinds: CustomStatKind[] }[] = [
  { key: 'time', kinds: ['single', 'percentile'] },
  { key: 'average', kinds: ['average', 'rollingAverage', 'trend'] },
  { key: 'consistency', kinds: ['stdDev', 'cv', 'subX', 'subStreak'] },
  { key: 'count', kinds: ['penaltyRate', 'count', 'practiceTime'] },
]

const kindGroups = computed(() => KIND_GROUPS.map((group) => [
  { type: 'label' as const, label: t(`group.${group.key}`) },
  ...group.kinds.map((kind) => ({
    value: kind,
    label: t(`kind.${kind}.name`),
    description: t(`kind.${kind}.description`),
    icon: KIND_ICONS[kind],
  })),
]))

const currentKindIcon = computed(() => KIND_ICONS[draft.value.kind])

/** Kinds whose only settings are the scope and appearance. */
const KINDS_WITHOUT_OPTIONS: CustomStatKind[] = ['stdDev', 'cv', 'count', 'practiceTime']

const extremeItems = computed(() => [
  { label: t('extreme.best'), value: 'best' },
  { label: t('extreme.worst'), value: 'worst' },
])
const sizeModeItems = computed(() => [
  { label: t('sizeMode.all'), value: 'all' },
  { label: t('sizeMode.count'), value: 'count' },
])
const pickItems = computed(() => [
  { label: t('pick.latest'), value: 'latest' },
  { label: t('pick.best'), value: 'best' },
  { label: t('pick.worst'), value: 'worst' },
])
const methodItems = computed(() => [
  { label: t('method.wca'), value: 'wca' },
  { label: t('method.mean'), value: 'mean' },
])
const streakItems = computed(() => [
  { label: t('streak.current'), value: 'current' },
  { label: t('streak.best'), value: 'best' },
])
const penaltyItems = computed(() => [
  { label: 'DNF', value: 'dnf' },
  { label: '+2', value: '+2' },
  { label: t('penalty.any'), value: 'any' },
])
// "Last X solves" would always count X, so the count stat only offers all / last days.
const scopeItems = computed(() => [
  { label: t('scope.all'), value: 'all' },
  ...(draft.value.kind === 'count' ? [] : [{ label: t('scope.solves'), value: 'solves' }]),
  { label: t('scope.days'), value: 'days' },
])

/** Average of every solve vs. a fixed number of solves. */
const averageSizeMode = computed({
  get: () => (draft.value.kind === 'average' && draft.value.size === null ? 'all' : 'count'),
  set: (mode: string) => {
    if (draft.value.kind !== 'average') return
    draft.value.size = mode === 'all' ? null : 5
  },
})

const thresholdSeconds = computed({
  get: () => ('thresholdMs' in draft.value ? draft.value.thresholdMs / 1000 : 0),
  set: (seconds: number | null | undefined) => {
    if (!('thresholdMs' in draft.value)) return
    draft.value.thresholdMs = Math.max(10, Math.round((seconds ?? 0) * 1000))
  },
})

function save() {
  const stat = normalizeCustomStat({ ...toRaw(draft.value), label: draft.value.label?.trim() || undefined })
  if (!stat) return
  emits('save', stat)
  model.value = false
}
</script>

<i18n src="./StatEditor.i18n.json"></i18n>
