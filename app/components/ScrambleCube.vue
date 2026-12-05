<script setup lang="ts">
import type { PuzzleDefinition } from '~~/lib/puzzle/puzzlesDefinition';

const props = withDefaults(defineProps<{
  scramble: string
  cubeDefinition?: PuzzleDefinition
  alt?: string
  /** Only apply the first `step` moves (scramble playback); all of them when omitted. */
  step?: number
}>(), {
  alt: 'Scramble preview',
  cubeDefinition: undefined,
  step: undefined,
})

// Build the unfolded net for the given scramble as a data-URI SVG (classic
// cross: U on top, L F R B middle, D bottom), used directly as an <img src>.
// The engine is loaded lazily from the puzzle definition.
const src = ref('')

watch(() => [props.cubeDefinition, props.scramble, props.step] as const, async ([definition, scramble, step], _, onCleanup) => {
  let cancelled = false
  onCleanup(() => { cancelled = true })

  const cube = await definition?.createEngine?.()
  if (cancelled) return
  if (!cube) {
    src.value = ''
    return
  }
  const allMoves = scramble.trim().split(/\s+/).filter(Boolean)
  const moves = step === undefined ? allMoves : allMoves.slice(0, step)
  try {
    if (moves.length) cube.applyMoves(moves)
  } catch {
    // The scramble can briefly belong to the previous puzzle while switching.
    src.value = ''
    return
  }
  src.value = cube.renderSvgDataUri?.() ?? ''
}, { immediate: true })
</script>

<template>
  <img class="inline-block" :src="src" :alt="props.alt">
</template>
