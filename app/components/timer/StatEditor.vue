<template>
  <UModal v-model:open="model" :title="isNew ? t('titleAdd') : t('titleEdit')" :ui="{ footer: 'justify-between' }">
    <template #body>
      <div class="flex flex-col gap-5">
        <!-- Type -->
        <section class="flex flex-col gap-2">
          <h3 class="text-xs font-semibold uppercase tracking-widest text-muted">{{ t('section.type') }}</h3>
          <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <button v-for="kind in kinds" :key="kind.value" type="button"
              class="flex flex-col items-start gap-1 rounded-lg p-2.5 text-left ring transition"
              :class="draft.kind === kind.value
                ? 'bg-primary/10 ring-2 ring-primary text-primary'
                : 'bg-elevated/40 ring-default hover:bg-elevated'" @click="changeKind(kind.value)">
              <UIcon :name="kind.icon" class="size-5" />
              <span class="text-sm font-semibold" :class="draft.kind === kind.value ? '' : 'text-highlighted'">
                {{ t(`kind.${kind.value}.name`) }}
              </span>
              <span class="text-xs leading-snug text-muted">{{ t(`kind.${kind.value}.description`) }}</span>
            </button>
          </div>
        </section>

        <!-- Kind-specific options -->
        <section v-if="draft.kind !== 'stdDev' && draft.kind !== 'count'" class="flex flex-col gap-3">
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

          <template v-else-if="draft.kind === 'subX'">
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
          <TimerStatTile :stat="draft" :solves="solves" class="sm:max-w-1/2" />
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

const kinds: { value: CustomStatKind, icon: string }[] = [
  { value: 'single', icon: 'i-mdi-trophy-outline' },
  { value: 'average', icon: 'i-mdi-chart-line' },
  { value: 'rollingAverage', icon: 'i-mdi-podium' },
  { value: 'stdDev', icon: 'i-mdi-chart-bell-curve' },
  { value: 'subX', icon: 'i-mdi-timer-outline' },
  { value: 'penaltyRate', icon: 'i-mdi-alert-circle-outline' },
  { value: 'count', icon: 'i-mdi-counter' },
]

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
  get: () => (draft.value.kind === 'subX' ? draft.value.thresholdMs / 1000 : 0),
  set: (seconds: number | null | undefined) => {
    if (draft.value.kind !== 'subX') return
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
