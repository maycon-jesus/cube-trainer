<template>
  <UModal v-model:open="model" :title="t('timer.solves.add.title')" :ui="{ footer: 'justify-end' }">
    <template #body>
      <form class="flex flex-col gap-4" @submit.prevent="submit()">
        <UFormField :label="t('timer.solves.add.time')" :help="t('timer.solves.add.timeHint')">
          <UInput v-model="displayTime" placeholder="0.00" inputmode="numeric" autofocus size="xl"
            class="w-full" :ui="{ base: 'font-mono tabular-nums tracking-wide' }" />
        </UFormField>
        <UFormField :label="t('timer.solves.add.scramble')">
          <UInput v-model="scramble" :placeholder="t('timer.solves.add.scramblePlaceholder')" class="w-full" />
        </UFormField>
        <UTabs v-model="penalty" :items="penaltyItems" :color="PENALTY_COLORS[penalty]" :content="false" size="sm" />
        <div v-if="editable" class="grid grid-cols-2 gap-4">
          <UFormField :label="t('timer.solves.add.date')">
            <CustomDatePicker v-model="date" :button-label="t('timer.solves.add.date')" class="w-full" />
          </UFormField>
          <UFormField :label="t('timer.solves.add.clock')">
            <CustomTimePicker v-model="time" :button-label="t('timer.solves.add.clock')" class="w-full" />
          </UFormField>
          <SessionSelector v-model="localSessionId" class="col-span-2" />
          <SessionPuzzleSelector v-model="localPuzzle" class="col-span-2" />
        </div>
      </form>
    </template>
    <template #footer>
      <UButton :label="t('timer.solves.add.cancel')" color="neutral" variant="ghost" @click="model = false" />
      <UButton :label="t('timer.solves.add.confirm')" :disabled="!canSubmit" @click="submit()" />
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { CalendarDate, Time, getLocalTimeZone, today } from '@internationalized/date'
import { useSolvesStore, type Penalty, type Type } from '~/stores/db/solves';

const props = defineProps<{
  sessionId: string
  puzzle: string
  type: Type
  trainingAlgorithmId?: string
  editable?: boolean
}>()

const emits = defineEmits<{
  (e: 'added'): void
}>()

const model = defineModel<boolean>()

const { t } = useI18n()
const solvesStore = useSolvesStore()

const digits = ref('')
const scramble = ref('')
const penalty = ref<Penalty>('none')
const localSessionId = ref(props.sessionId)
const localPuzzle = ref(props.puzzle)
const date = shallowRef<CalendarDate>(today(getLocalTimeZone()))
const time = shallowRef<Time>(new Time())

const penaltyItems = computed(() => [
  { label: t('timer.solves.add.penaltyNone'), value: 'none' },
  { label: '+2', value: '+2' },
  { label: 'DNF', value: 'dnf' },
])

// Timer-style mask: digits fill from the right (cc, ss, mm), formatted live.
const displayTime = computed({
  get: () => formatTimeDigits(digits.value),
  set: (value: string) => {
    digits.value = value.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 7)
  },
})

const ms = computed(() => parseTimeToMs(displayTime.value) || 0)

const createdAt = computed(() => {
  if (!props.editable || !date.value || !time.value) return Date.now()
  const d = date.value
  return new Date(d.year, d.month - 1, d.day, time.value.hour, time.value.minute).getTime()
})

const canSubmit = computed(() => {
  if (!ms.value) return false
  if (!props.editable) return true
  return !!localSessionId.value && !!localPuzzle.value && !!date.value && !!time.value
})

watch(model, (open) => {
  if (!open) return
  digits.value = ''
  scramble.value = ''
  penalty.value = 'none'
  localSessionId.value = props.sessionId
  localPuzzle.value = props.puzzle
  const now = new Date()
  date.value = today(getLocalTimeZone())
  time.value = new Time(now.getHours(), now.getMinutes())
})

async function submit() {
  if (!canSubmit.value) return
  await solvesStore.add({
    ms: ms.value,
    scramble: scramble.value.trim(),
    penalty: penalty.value,
    createdAt: createdAt.value,
    puzzleId: props.editable ? localPuzzle.value : props.puzzle,
    type: props.type,
    sessionId: props.editable ? localSessionId.value : props.sessionId,
    trainingAlgorithmId: props.trainingAlgorithmId || undefined,
  })
  model.value = false
  emits('added')
}
</script>
