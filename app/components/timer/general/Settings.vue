<template>
  <UModal v-model:open="open" :title="t('title')" :description="t('description')" scrollable>
    <template #body>
      <div class="flex flex-col gap-6">
        <!-- General -->
        <section class="flex flex-col gap-4">
          <h3 class="text-xs font-semibold uppercase tracking-wide text-muted">{{ t('sections.general') }}</h3>

          <USwitch :model-value="settings.fullscreen" :label="t('fullscreen.label')"
            :description="t('fullscreen.description')"
            @update:model-value="(v) => update((s) => { s.fullscreen = v })" />

          <UFormField :label="t('hold.label')" :description="t('hold.description')">
            <div class="flex items-center gap-3">
              <USlider :model-value="settings.holdMs" :min="HOLD_MIN_MS" :max="HOLD_MAX_MS" :step="50" class="flex-1"
                @update:model-value="(v) => update((s) => { s.holdMs = Number(v) })" />
              <span class="w-16 text-right text-sm tabular-nums text-highlighted">{{ holdLabel }}</span>
            </div>
          </UFormField>

          <UFormField :label="t('timeDisplay.label')" :description="t('timeDisplay.description')">
            <USelect :items="timeDisplayItems" :model-value="settings.timeDisplay" class="w-full"
              @update:model-value="(v) => update((s) => { s.timeDisplay = v as TimerTimeDisplay })" />
          </UFormField>

          <USwitch :model-value="settings.stopWithAnyKey" :label="t('stopWithAnyKey.label')"
            :description="t('stopWithAnyKey.description')"
            @update:model-value="(v) => update((s) => { s.stopWithAnyKey = v })" />
        </section>

        <USeparator v-if="isTraining" />

        <!-- Training (only on the training timer) -->
        <section v-if="isTraining" class="flex flex-col gap-4">
          <h3 class="text-xs font-semibold uppercase tracking-wide text-muted">{{ t('sections.training') }}</h3>

          <USwitch :model-value="settings.showTrainingCase" :label="t('showTrainingCase.label')"
            :description="t('showTrainingCase.description')"
            @update:model-value="(v) => update((s) => { s.showTrainingCase = v })" />

          <USwitch :model-value="settings.showTrainingSolution" :disabled="!settings.showTrainingCase"
            :label="t('showTrainingSolution.label')" :description="t('showTrainingSolution.description')"
            @update:model-value="(v) => update((s) => { s.showTrainingSolution = v })" />

          <UFormField :label="t('trainingSelection.label')">
            <USelect :items="trainingSelectionItems" :model-value="settings.trainingSelection"
              :icon="TRAINING_SELECTION_ICONS[settings.trainingSelection]"
              :ui="{ itemDescription: 'text-clip whitespace-normal', content: 'max-h-96' }" class="w-full"
              @update:model-value="(v) => update((s) => { s.trainingSelection = v as TrainingSelectionMode })" />
          </UFormField>
        </section>

        <USeparator />

        <!-- Inspection -->
        <section class="flex flex-col gap-4">
          <h3 class="text-xs font-semibold uppercase tracking-wide text-muted">{{ t('sections.inspection') }}</h3>

          <USwitch :model-value="settings.inspection.enabled" :label="t('inspection.label')"
            :description="t('inspection.description')"
            @update:model-value="(v) => update((s) => { s.inspection.enabled = v })" />

          <template v-if="settings.inspection.enabled">
            <UFormField :label="t('inspection.seconds')" :description="t('inspection.secondsDescription')">
              <UInputNumber :model-value="settings.inspection.seconds" :min="INSPECTION_MIN_SECONDS"
                :max="INSPECTION_MAX_SECONDS" class="w-40"
                @update:model-value="(v) => v != null && update((s) => { s.inspection.seconds = Number(v) })" />
            </UFormField>

            <USwitch :model-value="settings.inspection.autoPenalty" :label="t('inspection.autoPenalty')"
              :description="t('inspection.autoPenaltyDescription')"
              @update:model-value="(v) => update((s) => { s.inspection.autoPenalty = v })" />

            <USwitch :model-value="settings.inspection.alerts" :label="t('inspection.alerts')"
              :description="t('inspection.alertsDescription')"
              @update:model-value="(v) => update((s) => { s.inspection.alerts = v })" />
          </template>
        </section>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full justify-between gap-2">
        <UButton icon="i-mdi-restore" :label="t('restore')" color="neutral" variant="ghost"
          @click="configStore.resetTimerSettings()" />
        <UButton :label="t('close')" @click="open = false" />
      </div>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { useConfigStore } from '~/stores/db/config'
import {
  HOLD_MAX_MS, HOLD_MIN_MS, INSPECTION_MAX_SECONDS, INSPECTION_MIN_SECONDS, TIMER_TIME_DISPLAYS,
  type TimerSettings, type TimerTimeDisplay,
} from '~/utils/timerSettings'
import { TRAINING_SELECTION_MODES, type TrainingSelectionMode } from '~/utils/trainingSelection'

const open = defineModel<boolean>('open', { default: false })

const { t } = useI18n()
const configStore = useConfigStore()

const settings = computed(() => configStore.timerSettings)

const route = useRoute()
const getRouteBaseName = useRouteBaseName()
const isTraining = computed(() => getRouteBaseName(route) === 'training-timer')

const holdLabel = computed(() => {
  const ms = settings.value.holdMs
  return ms === 0 ? t('hold.none') : `${(ms / 1000).toFixed(2)}s`
})

const timeDisplayItems = computed(() =>
  TIMER_TIME_DISPLAYS.map((value) => ({ value, label: t(`timeDisplay.options.${value}`) })),
)

const TRAINING_SELECTION_ICONS: Record<TrainingSelectionMode, string> = {
  random: 'i-mdi-dice-5',
  shuffle: 'i-mdi-shuffle-variant',
  leastPracticed: 'i-mdi-scale-balance',
  slowest: 'i-mdi-speedometer-slow',
  leitner: 'i-mdi-cards-outline',
  smart: 'i-mdi-brain',
}

const trainingSelectionItems = computed(() =>
  TRAINING_SELECTION_MODES.map((value) => ({
    value,
    icon: TRAINING_SELECTION_ICONS[value],
    label: t(`trainingSelection.options.${value}`),
    description: t(`trainingSelection.descriptions.${value}`),
  })),
)

function update(mutate: (target: TimerSettings) => void) {
  const next: TimerSettings = JSON.parse(JSON.stringify(settings.value))
  mutate(next)
  configStore.setTimerSettings(next)
}
</script>

<i18n src="./Settings.i18n.json"></i18n>
