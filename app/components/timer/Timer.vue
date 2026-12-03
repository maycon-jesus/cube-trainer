<template>
  <UCard class="cursor-pointer select-none transition-[box-shadow,background-color] duration-200"
    :class="surfaceClass"
    :ui="{ root: 'ring-2 flex flex-col', body: 'flex-1 min-h-[340px] flex flex-col items-center justify-center p-4 sm:p-4' }"
    v-on="touchHandlers">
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
        <UButton :label="t('timer.actions.ok')" :color="PENALTY_COLORS.none" size="sm"
          :variant="lastSolve?.penalty === 'none' ? 'solid' : 'outline'" @click="setPenalty('none')" />
        <UButton label="+2" :color="PENALTY_COLORS['+2']" size="sm" :variant="lastSolve?.penalty === '+2' ? 'solid' : 'outline'"
          @click="setPenalty('+2')" />
        <UButton label="DNF" :color="PENALTY_COLORS.dnf" size="sm" :variant="lastSolve?.penalty === 'dnf' ? 'solid' : 'outline'"
          @click="setPenalty('dnf')" />
        <UButton icon="i-mdi-delete-outline" color="error" variant="ghost" size="sm" :aria-label="t('timer.solves.remove')"
          @click="deleteSolve()" />
      </div>
      <i18n-t v-else-if="phase !== 'running'" key="hint" keypath="timer.hint" tag="div"
        class="text-sm text-muted" scope="global">
        <template #key>
          <UKbd :value="t('timer.hintKey')" />
        </template>
      </i18n-t>
    </Transition>
    </div>
  </UCard>
</template>

<script setup lang="ts">
import type { Type, Solve, Penalty } from '~/stores/db/solves';

const { t } = useI18n()
const posthog = usePostHog()

const props = defineProps<{
  lastSolve?: Solve
  type: Type
  puzzle: string
  sessionId: string
  trainingAlgorithmId?: string
  scramble: string
}>()
const emits = defineEmits<{
  (e: 'solve', solve: Omit<Solve, 'id'>): void
  (e: 'start' | 'stop' | 'delete'): void
  (e: 'penalty', penalty: Penalty): void
}>()

// Quick-adjust controls for the just-finished solve (below the time).
const showActions = computed(() => phase.value === 'idle' && !!props.lastSolve)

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

// --- Timer state machine --------------------------------------------------
// idle -> holding -> ready -> running -> idle
type Phase = 'idle' | 'holding' | 'ready' | 'running'
const phase = ref<Phase>('idle')
const HOLD_THRESHOLD = 300 // ms the spacebar must be held before it goes "ready"

const elapsed = ref(0)
let startTime = 0
let rafId: number | null = null
let holdTimer: ReturnType<typeof setTimeout> | null = null

const display = computed(() => {
  if (phase.value === 'running') return formatMs(elapsed.value)
  const last = props.lastSolve
  if (phase.value === 'idle' && last) return formatSolve(last)
  return formatMs(elapsed.value)
})

const timerColor = computed(() => {
  if (phase.value === 'ready') return 'text-success'
  if (phase.value === 'holding') return 'text-warning'
  return 'text-highlighted'
})

const surfaceClass = computed(() => ({
  idle: 'ring-transparent',
  holding: 'ring-warning/60 bg-warning/5',
  ready: 'ring-success/70 bg-success/10 shadow-[0_0_44px] shadow-success/20',
  running: 'ring-primary/40',
}[phase.value]))

function tick() {
  elapsed.value = performance.now() - startTime
  rafId = requestAnimationFrame(tick)
}

function startRunning() {
  phase.value = 'running'
  emits('start')
  startTime = performance.now()
  elapsed.value = 0
  rafId = requestAnimationFrame(tick)
}

async function stopRunning() {
  if (rafId !== null) cancelAnimationFrame(rafId)
  rafId = null
  const ms = performance.now() - startTime
  elapsed.value = ms
  phase.value = 'idle'
  emits('solve', { ms, scramble: props.scramble, penalty: 'none', createdAt: Date.now(), type: props.type, puzzleId: props.puzzle, sessionId: props.sessionId, trainingAlgorithmId: props.trainingAlgorithmId || undefined })
  // Evento customizado no PostHog. Só metadados não identificáveis (sem tempo nem scramble).
  posthog?.capture('solve_completed', {
    puzzle: props.puzzle,
    type: props.type,
    training_algorithm_id: props.trainingAlgorithmId || undefined,
  })
  emits('stop')
}

// --- Press/release --------------------------------------------------------
/** Stops a running timer or starts arming. Returns whether it armed. */
function press(): boolean {
  if (phase.value === 'running') {
    stopRunning()
    return false
  }
  if (phase.value !== 'idle') return false
  phase.value = 'holding'
  holdTimer = setTimeout(() => {
    if (phase.value === 'holding') phase.value = 'ready'
  }, HOLD_THRESHOLD)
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
  if (phase.value === 'ready') startRunning()
  else if (phase.value === 'holding') phase.value = 'idle'
}

function disarm() {
  clearHoldTimer()
  if (phase.value === 'holding' || phase.value === 'ready') phase.value = 'idle'
}

// --- Keyboard handling ----------------------------------------------------
function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  if (target.closest('input, textarea, select, [role="textbox"], [role="combobox"], [role="listbox"], [role="menu"], [role="dialog"]')) return true
  return false
}

function onKeyDown(e: KeyboardEvent) {
  if (e.code !== 'Space') return
  if (isEditableTarget(e.target)) return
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
  lockScroll: () => phase.value === 'ready',
})


// --- Lifecycle ------------------------------------------------------------
onBeforeMount(() => {
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('keyup', onKeyUp)
  if (rafId !== null) cancelAnimationFrame(rafId)
  if (holdTimer) clearTimeout(holdTimer)
})
</script>
