import type { MaybeRefOrGetter } from 'vue'

export const SCRAMBLE_PLAYBACK_SPEEDS = [0.5, 1, 2, 3] as const

const BASE_MOVE_INTERVAL_MS = 1000

/**
 * Step-by-step playback of a scramble. `step` is how many moves are applied:
 * 0 is the solved puzzle and `moves.length` the fully scrambled one (the
 * default, so the preview looks the same while nothing is played).
 */
export function useScramblePlayback(scramble: MaybeRefOrGetter<string>) {
  const moves = computed(() => toValue(scramble).trim().split(/\s+/).filter(Boolean))
  const total = computed(() => moves.value.length)

  const step = ref(total.value)
  const playing = ref(false)
  const speed = ref<number>(1)

  /** True while the preview is not just showing the full scramble. */
  const active = computed(() => playing.value || step.value < total.value)
  const currentMove = computed(() => (step.value > 0 ? moves.value[step.value - 1] : undefined))

  let timer: ReturnType<typeof setTimeout> | undefined

  function clear() {
    clearTimeout(timer)
    timer = undefined
  }

  function schedule() {
    clear()
    timer = setTimeout(() => {
      if (step.value >= total.value) {
        playing.value = false
        return
      }
      step.value++
      if (step.value >= total.value) playing.value = false
      else schedule()
    }, BASE_MOVE_INTERVAL_MS / speed.value)
  }

  function play() {
    if (!total.value) return
    // Starting from the end replays from the solved state.
    if (step.value >= total.value) step.value = 0
    playing.value = true
    schedule()
  }

  function pause() {
    playing.value = false
    clear()
  }

  function toggle() {
    if (playing.value) pause()
    else play()
  }

  function seek(value: number) {
    pause()
    step.value = Math.min(Math.max(value, 0), total.value)
  }

  const next = () => seek(step.value + 1)
  const prev = () => seek(step.value - 1)
  const restart = () => seek(0)
  /** Back to the default view: the whole scramble applied. */
  const stop = () => seek(total.value)

  // Speed changes apply to the next move right away.
  watch(speed, () => {
    if (playing.value) schedule()
  })

  watch(moves, () => {
    pause()
    step.value = total.value
  })

  onScopeDispose(clear)

  return { moves, total, step, playing, speed, active, currentMove, play, pause, toggle, seek, next, prev, restart, stop }
}

export type ScramblePlayback = ReturnType<typeof useScramblePlayback>
