<template>
  <UCard class="cursor-pointer select-none transition-[box-shadow,background-color] duration-200"
    :class="surfaceClass"
    :ui="{ root: 'ring-2 flex flex-col', body: 'flex-1 min-h-[340px] flex flex-col items-center justify-center p-4 sm:p-4' }"
    v-on="touchHandlers">
    <!-- Extra info pinned to the corner while fullscreen (e.g. the training case). Not interactive, so
         touches still reach the timer. -->
    <div v-if="fullscreen && $slots.fullscreen" class="pointer-events-none absolute left-4 top-4 max-w-[min(26rem,calc(100%-2rem))] rounded-lg bg-elevated/60 p-3 ring ring-default">
      <slot name="fullscreen" />
    </div>
    <div class="text-[clamp(3.5rem,15vw,10rem)] font-bold leading-none tracking-tight tabular-nums transition"
      :class="[timerColor, { 'scale-105': phase === 'ready' }]">
      {{ display }}
    </div>
    <!-- Fixed-height slot so the time stays put when the hint/actions swap or disappear -->
    <div class="mt-6 min-h-8 flex items-center justify-center">
    <Transition mode="out-in" enter-active-class="transition-opacity duration-150"
      leave-active-class="transition-opacity duration-150" enter-from-class="opacity-0" leave-to-class="opacity-0">
      <div v-if="showActions" key="actions" class="flex flex-wrap items-center justify-center gap-2"
        @touchstart.stop @touchend.stop>
        <UButton :label="t('ok')" :color="PENALTY_COLORS.none" size="sm"
          :variant="lastSolve?.penalty === 'none' ? 'solid' : 'outline'" @click="setPenalty('none')" />
        <UButton label="+2" :color="PENALTY_COLORS['+2']" size="sm" :variant="lastSolve?.penalty === '+2' ? 'solid' : 'outline'"
          @click="setPenalty('+2')" />
        <UButton label="DNF" :color="PENALTY_COLORS.dnf" size="sm" :variant="lastSolve?.penalty === 'dnf' ? 'solid' : 'outline'"
          @click="setPenalty('dnf')" />
        <UButton icon="i-mdi-delete-outline" color="error" variant="ghost" size="sm" :aria-label="t('remove')"
          @click="deleteSolve()" />
      </div>
      <i18n-t v-else-if="phase !== 'running'" :key="hintKeypath" :keypath="hintKeypath" tag="div"
        class="text-sm text-muted">
        <template #key>
          <UKbd :value="t('hintKey')" />
        </template>
      </i18n-t>
    </Transition>
    </div>
  </UCard>
</template>

<script setup lang="ts">
import type { Type, Solve, Penalty } from '~/stores/db/solves';
import { useConfigStore } from '~/stores/db/config'
import { INSPECTION_DNF_GRACE_MS } from '~/utils/timerSettings'

const { t } = useI18n()
const posthog = usePostHog()

const props = defineProps<{
  lastSolve?: Solve
  type: Type
  puzzle: string
  sessionId: string
  trainingAlgorithmId?: string
  scramble: string
  /** Ignores key/touch presses (e.g. while the layout is being edited). */
  disabled?: boolean
}>()
const emits = defineEmits<{
  (e: 'solve', solve: Omit<Solve, 'id'>): void
  (e: 'start' | 'stop' | 'delete'): void
  (e: 'penalty', penalty: Penalty): void
}>()

// Quick-adjust controls for the just-finished solve (below the time).
// Hidden while the just-finished solve is still being saved, so they never act on the previous one.
const showActions = computed(() => phase.value === 'idle' && !!props.lastSolve && !pendingSolve.value)

const hintKeypath = computed(() => {
  if (inspecting.value) return 'hintInspecting'
  return settings.value.inspection.enabled ? 'hintInspection' : 'hint'
})

function blurActive() {
  (document.activeElement as HTMLElement | null)?.blur()
}
function setPenalty(penalty: Penalty) {
  emits('penalty', penalty)
  blurActive()
}
function deleteSolve() {
  emits('delete')
  blurActive()
}

// --- Settings -------------------------------------------------------------
const configStore = useConfigStore()
const settings = computed(() => configStore.timerSettings)

// --- Timer state machine --------------------------------------------------
// idle -> [inspecting] -> holding -> ready -> running -> idle
// With inspection on, a press+release in idle starts it; holding/ready then happen during inspection.
type Phase = 'idle' | 'inspecting' | 'holding' | 'ready' | 'running'
const phase = ref<Phase>('idle')

const elapsed = ref(0)
let startTime = 0
let rafId: number | null = null
let holdTimer: ReturnType<typeof setTimeout> | null = null

// Inspection
let inspectionStart: number | null = null
const inspectionElapsed = ref(0)
const inspecting = ref(false)
/** Pressed in idle with inspection on: inspection begins on release. */
let pendingInspection = false
/** Penalty earned by running over inspection, applied to the solve. */
let inspectionPenalty: Penalty = 'none'
let alertsPlayed = 0

/**
 * The solve just stopped, shown until it comes back as `lastSolve`. Saving is async, so without this the
 * display would briefly flash the previous solve's time.
 */
const pendingSolve = shallowRef<Omit<Solve, 'id'> | null>(null)
watch(() => props.lastSolve?.id, () => { pendingSolve.value = null })

const inspectionLimitMs = computed(() => settings.value.inspection.seconds * 1000)

/** Whether the timer takes the whole screen right now. */
const fullscreen = computed(() => settings.value.fullscreen && (phase.value === 'running' || inspecting.value))

const display = computed(() => {
  if (phase.value === 'running') {
    if (settings.value.timeDisplay === 'hidden') return t('solving')
    if (settings.value.timeDisplay === 'seconds') return Math.floor(elapsed.value / 1000).toString()
    return formatMs(elapsed.value)
  }
  if (inspecting.value) {
    const over = inspectionElapsed.value - inspectionLimitMs.value
    if (over <= 0) return Math.ceil(-over / 1000).toString()
    if (!settings.value.inspection.autoPenalty) return '0'
    return over > INSPECTION_DNF_GRACE_MS ? 'DNF' : '+2'
  }
  const last = pendingSolve.value ?? props.lastSolve
  if (phase.value === 'idle' && last) return formatSolve(last as Solve)
  return formatMs(elapsed.value)
})

const timerColor = computed(() => {
  if (phase.value === 'ready') return 'text-success'
  if (phase.value === 'holding') return 'text-warning'
  if (phase.value === 'inspecting') {
    const left = inspectionLimitMs.value - inspectionElapsed.value
    if (left <= 0) return 'text-error'
    if (left <= 3000) return 'text-warning'
    return 'text-info'
  }
  return 'text-highlighted'
})

const surfaceClass = computed(() => {
  // Fullscreen must stay opaque: the translucent tints would replace the card's background.
  if (fullscreen.value) {
    const ring = { idle: 'ring-primary', inspecting: 'ring-info', holding: 'ring-warning', ready: 'ring-success', running: 'ring-primary' }[phase.value]
    return ['fixed inset-0 z-50 rounded-none ring-8 bg-default', ring]
  }
  return {
    idle: 'ring-transparent',
    inspecting: 'ring-info/50 bg-info/5',
    holding: 'ring-warning/60 bg-warning/5',
    ready: 'ring-success/70 bg-success/10 shadow-[0_0_44px] shadow-success/20',
    running: 'ring-primary/40',
  }[phase.value]
})

function cancelFrame() {
  if (rafId !== null) cancelAnimationFrame(rafId)
  rafId = null
}

function tick() {
  elapsed.value = performance.now() - startTime
  rafId = requestAnimationFrame(tick)
}

// --- Inspection -----------------------------------------------------------
let audio: AudioContext | null = null

function beep(frequency: number) {
  try {
    audio ??= new AudioContext()
    const osc = audio.createOscillator()
    const gain = audio.createGain()
    osc.frequency.value = frequency
    gain.gain.setValueAtTime(0.15, audio.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.25)
    osc.connect(gain).connect(audio.destination)
    osc.start()
    osc.stop(audio.currentTime + 0.25)
  } catch {
    // Audio unavailable: alerts are best-effort.
  }
}

/** Elapsed ms at which the alerts fire: WCA's 8s and 12s calls, scaled to the configured limit. */
const alertMarks = computed(() => {
  const limit = inspectionLimitMs.value
  return [limit - 7000, limit - 3000].filter((mark) => mark > 0)
})

function inspectionTick() {
  if (inspectionStart === null) return
  inspectionElapsed.value = performance.now() - inspectionStart
  const marks = alertMarks.value
  while (alertsPlayed < marks.length && inspectionElapsed.value >= marks[alertsPlayed]!) {
    if (settings.value.inspection.alerts) beep(alertsPlayed === marks.length - 1 ? 1320 : 880)
    alertsPlayed++
  }
  rafId = requestAnimationFrame(inspectionTick)
}

function startInspection() {
  inspectionStart = performance.now()
  inspectionElapsed.value = 0
  inspecting.value = true
  alertsPlayed = 0
  phase.value = 'inspecting'
  emits('start')
  // Created inside the user gesture so later beeps are allowed to play.
  if (settings.value.inspection.alerts) audio ??= new AudioContext()
  rafId = requestAnimationFrame(inspectionTick)
}

function endInspection() {
  cancelFrame()
  inspectionStart = null
  inspecting.value = false
}

function cancelInspection() {
  if (!inspecting.value) return
  clearHoldTimer()
  endInspection()
  phase.value = 'idle'
  emits('stop')
}

function penaltyForInspection(): Penalty {
  if (inspectionStart === null || !settings.value.inspection.autoPenalty) return 'none'
  const over = performance.now() - inspectionStart - inspectionLimitMs.value
  if (over > INSPECTION_DNF_GRACE_MS) return 'dnf'
  return over > 0 ? '+2' : 'none'
}

// --- Running --------------------------------------------------------------
function startRunning() {
  const wasInspecting = inspecting.value
  inspectionPenalty = penaltyForInspection()
  endInspection()
  pendingSolve.value = null
  phase.value = 'running'
  if (!wasInspecting) emits('start')
  startTime = performance.now()
  elapsed.value = 0
  rafId = requestAnimationFrame(tick)
}

async function stopRunning() {
  cancelFrame()
  const ms = performance.now() - startTime
  elapsed.value = ms
  const solve: Omit<Solve, 'id'> = { ms, scramble: props.scramble, penalty: inspectionPenalty, createdAt: Date.now(), type: props.type, puzzleId: props.puzzle, sessionId: props.sessionId, trainingAlgorithmId: props.trainingAlgorithmId || undefined }
  pendingSolve.value = solve
  phase.value = 'idle'
  emits('solve', solve)
  inspectionPenalty = 'none'
  // Evento customizado no PostHog. Só metadados não identificáveis (sem tempo nem scramble).
  posthog?.capture('solve_completed', {
    puzzle: props.puzzle,
    type: props.type,
    training_algorithm_id: props.trainingAlgorithmId || undefined,
    inspection: settings.value.inspection.enabled,
  })
  emits('stop')
}

// --- Press/release --------------------------------------------------------
/** Phase to fall back to when a hold is released too early or cancelled. */
function restingPhase(): Phase {
  return inspecting.value ? 'inspecting' : 'idle'
}

function arm() {
  const holdMs = settings.value.holdMs
  if (holdMs <= 0) {
    phase.value = 'ready'
    return
  }
  phase.value = 'holding'
  holdTimer = setTimeout(() => {
    if (phase.value === 'holding') phase.value = 'ready'
  }, holdMs)
}

/** Stops a running timer or starts arming. Returns whether it armed. */
function press(): boolean {
  if (phase.value === 'running') {
    stopRunning()
    return false
  }
  if (props.disabled) return false
  if (phase.value === 'inspecting') {
    arm()
    return true
  }
  if (phase.value !== 'idle') return false
  if (settings.value.inspection.enabled) {
    pendingInspection = true
    return true
  }
  arm()
  return true
}

function clearHoldTimer() {
  if (holdTimer) {
    clearTimeout(holdTimer)
    holdTimer = null
  }
}

function release() {
  clearHoldTimer()
  if (pendingInspection) {
    pendingInspection = false
    if (phase.value === 'idle' && !props.disabled) startInspection()
    return
  }
  if (phase.value === 'ready') startRunning()
  else if (phase.value === 'holding') phase.value = restingPhase()
}

function disarm() {
  clearHoldTimer()
  pendingInspection = false
  if (phase.value === 'holding' || phase.value === 'ready') phase.value = restingPhase()
}

// --- Keyboard handling ----------------------------------------------------
function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  if (target.closest('input, textarea, select, [role="textbox"], [role="combobox"], [role="listbox"], [role="menu"], [role="dialog"]')) return true
  return false
}

const MODIFIER_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab'])

function onKeyDown(e: KeyboardEvent) {
  if (isEditableTarget(e.target)) return
  if (phase.value === 'running' && e.code !== 'Space' && settings.value.stopWithAnyKey && !MODIFIER_KEYS.has(e.key)) {
    e.preventDefault()
    if (!e.repeat) press()
    return
  }
  if (e.key === 'Escape' && inspecting.value) {
    e.preventDefault()
    cancelInspection()
    return
  }
  if (e.code !== 'Space') return
  e.preventDefault()
  if (e.repeat) return
  press()
}

function onKeyUp(e: KeyboardEvent) {
  if (e.code !== 'Space') return
  if (isEditableTarget(e.target)) return
  e.preventDefault()
  release()
}

// --- Touch handling (mobile) ---------------------------------------------
const { handlers: touchHandlers } = useTouchPress({
  onPress: (e) => {
    if (phase.value === 'running' && e.cancelable) e.preventDefault()
    return press()
  },
  onRelease: release,
  onCancel: disarm,
  lockScroll: () => phase.value === 'ready' || inspecting.value,
})


// --- Lifecycle ------------------------------------------------------------
watch(() => props.disabled, (disabled) => {
  if (!disabled) return
  disarm()
  cancelInspection()
})

onBeforeMount(() => {
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('keyup', onKeyUp)
  cancelFrame()
  clearHoldTimer()
  audio?.close()
})
</script>

<i18n src="./Timer.i18n.json"></i18n>
