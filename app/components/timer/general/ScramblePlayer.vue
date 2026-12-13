<template>
  <UModal v-model:open="open" :title="t('title')">
    <template #body>
      <div class="flex flex-col items-center gap-4">
        <ScrambleCube v-if="cubeDefinition?.createEngine" :scramble="scramble" :cube-definition="cubeDefinition"
          :step="playback.step.value" class="h-auto w-full max-w-[340px]" />

        <div class="flex flex-col items-center gap-1.5 font-mono">
          <div v-for="(line, i) in lines" :key="i" class="flex flex-wrap justify-center gap-1.5">
            <UBadge v-for="move in line" :key="move.index" as="button" type="button" :label="move.label"
              :color="move.index === playback.step.value - 1 ? 'primary' : 'neutral'"
              :variant="move.index === playback.step.value - 1 ? 'solid' : 'soft'" size="lg"
              class="cursor-pointer font-mono font-semibold transition-opacity"
              :class="{ 'opacity-40': move.index >= playback.step.value }" @click="playback.seek(move.index + 1)" />
          </div>
        </div>

        <UProgress :model-value="playback.step.value" :max="playback.total.value || 1" size="xs" />

        <div class="hidden items-center gap-4 text-xs text-muted sm:flex">
          <span class="flex items-center gap-1.5"><UKbd :value="t('space')" size="sm" /> {{ t('playPause') }}</span>
          <span class="flex items-center gap-1.5">
            <UKbd value="arrowleft" size="sm" /><UKbd value="arrowright" size="sm" /> {{ t('step') }}
          </span>
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full items-center justify-between gap-2">
        <span class="font-mono text-sm text-muted">{{ playback.step.value }} / {{ playback.total.value }}</span>

        <div class="flex items-center gap-1">
          <UTooltip :text="t('restart')">
            <UButton icon="i-mdi-skip-previous" color="neutral" variant="ghost" :aria-label="t('restart')"
              :disabled="playback.step.value === 0" @click="playback.restart()" />
          </UTooltip>
          <UTooltip :text="t('previous')" :kbds="['arrowleft']">
            <UButton icon="i-mdi-chevron-left" color="neutral" variant="ghost" :aria-label="t('previous')"
              aria-keyshortcuts="ArrowLeft" :disabled="playback.step.value === 0" @click="playback.prev()" />
          </UTooltip>
          <UTooltip :text="playback.playing.value ? t('pause') : t('play')" :kbds="[t('space')]">
            <UButton :icon="playback.playing.value ? 'i-mdi-pause' : 'i-mdi-play'" color="primary"
              :aria-label="playback.playing.value ? t('pause') : t('play')" aria-keyshortcuts="Space"
              @click="playback.toggle()" />
          </UTooltip>
          <UTooltip :text="t('next')" :kbds="['arrowright']">
            <UButton icon="i-mdi-chevron-right" color="neutral" variant="ghost" :aria-label="t('next')"
              aria-keyshortcuts="ArrowRight" :disabled="playback.step.value >= playback.total.value"
              @click="playback.next()" />
          </UTooltip>
          <UTooltip :text="t('end')">
            <UButton icon="i-mdi-skip-next" color="neutral" variant="ghost" :aria-label="t('end')"
              :disabled="playback.step.value >= playback.total.value" @click="playback.stop()" />
          </UTooltip>
        </div>

        <UTooltip :text="t('speed')">
          <USelect v-model="speed" :items="speedItems" variant="ghost" class="w-20" :aria-label="t('speed')" />
        </UTooltip>
      </div>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import type { PuzzleDefinition } from '~~/lib/puzzle/puzzlesDefinition'
import { SCRAMBLE_PLAYBACK_SPEEDS, useScramblePlayback } from '~/composables/useScramblePlayback'

const props = defineProps<{
  scramble: string
  cubeDefinition?: PuzzleDefinition
}>()

const open = defineModel<boolean>('open', { default: false })

const { t } = useI18n()

const playback = useScramblePlayback(() => props.scramble)
const speed = playback.speed

const lines = computed(() => {
  let index = 0
  return getScrambleLines(props.scramble).map((line) =>
    line.split(/\s+/).filter(Boolean).map((label) => ({ label, index: index++ })),
  )
})

const speedItems = SCRAMBLE_PLAYBACK_SPEEDS.map((value) => ({ label: `${value}×`, value }))

// Keyboard shortcuts while the modal is open, whatever has focus inside it:
// Space toggles play/pause, ←/→ step through the moves. Captured on window
// and stopped so a focused button or select doesn't also react to the key.
const shortcuts: Record<string, () => void> = {
  Space: () => playback.toggle(),
  ArrowLeft: () => playback.prev(),
  ArrowRight: () => playback.next(),
}

function onKeyDown(e: KeyboardEvent) {
  const action = shortcuts[e.code]
  if (!action) return
  e.preventDefault()
  e.stopPropagation()
  if (e.code === 'Space' && e.repeat) return
  action()
}

// Space activates a focused button on keyup, so swallow that one too.
function onKeyUp(e: KeyboardEvent) {
  if (!shortcuts[e.code]) return
  e.preventDefault()
  e.stopPropagation()
}

function removeShortcuts() {
  window.removeEventListener('keydown', onKeyDown, true)
  window.removeEventListener('keyup', onKeyUp, true)
}

onBeforeUnmount(removeShortcuts)

// Opening starts playing from the solved state; closing stops it.
watch(open, (value) => {
  if (value) {
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('keyup', onKeyUp, true)
    playback.restart()
    playback.play()
  } else {
    removeShortcuts()
    playback.pause()
  }
}, { immediate: true })
</script>
<i18n src="./ScramblePlayer.i18n.json"></i18n>
