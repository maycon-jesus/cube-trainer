<template>
  <CustomCard :title="t('title')">
    <template #title-append>
      <div class="flex items-center gap-1">
        <UBadge v-if="moves.length" :label="String(moves.length)" color="neutral" variant="subtle" />
        <UTooltip :text="t('playScramble')">
          <UButton icon="i-mdi-play" color="neutral" variant="ghost" size="sm" :aria-label="t('playScramble')"
            :disabled="!moves.length" @click="openPlayer" />
        </UTooltip>
        <UTooltip :text="t('copyScramble')">
          <UButton :icon="copied ? 'i-mdi-check' : 'i-mdi-content-copy'" :color="copied ? 'success' : 'neutral'"
            variant="ghost" size="sm" :aria-label="t('copyScramble')" :disabled="!moves.length"
            @click="copyAll" />
        </UTooltip>
        <UTooltip :text="t('newScramble')">
          <UButton icon="i-mdi-refresh" color="neutral" variant="ghost" size="sm"
            :aria-label="t('newScramble')" @click="emits('refresh')" />
        </UTooltip>
      </div>
    </template>

    <div class="flex flex-col items-center gap-2 sm:gap-3 font-mono" @copy="onCopy">
      <div v-for="(line, i) in lines" :key="i" class="flex flex-wrap justify-center gap-1.5 sm:gap-2">
        <UBadge v-for="(move, j) in line" :key="j" :label="move" color="neutral" variant="soft" size="xl"
          class="font-mono font-semibold hover:text-primary justify-center"
          :class="lines.length > 1 ? 'text-base px-2.5 py-1 min-w-9 sm:text-lg sm:px-3 sm:py-1.5 sm:min-w-11' : 'text-lg px-3 py-1.5 min-w-11 sm:text-xl sm:px-3.5 sm:py-2 sm:min-w-13'" />
      </div>
    </div>

    <LazyTimerGeneralScramblePlayer v-if="playerLoaded" v-model:open="playerOpen" :scramble="scramble" :cube-definition="cubeDefinition" />
  </CustomCard>
</template>

<script setup lang="ts">
import type { PuzzleDefinition } from '~~/lib/puzzle/puzzlesDefinition'

const props = defineProps<{
  scramble: string
  cubeDefinition?: PuzzleDefinition
}>()

// The player (and its chunk) only loads on the first open, then stays mounted
// so closing keeps the modal's exit animation.
const playerOpen = ref(false)
const playerLoaded = ref(false)

function openPlayer() {
  playerLoaded.value = true
  playerOpen.value = true
}

const { t } = useI18n()

const emits = defineEmits<{
  (e: 'refresh'): void
}>()

const lines = computed(() =>
  getScrambleLines(props.scramble).map((line) => line.split(/\s+/).filter(Boolean)),
)

const moves = computed(() => lines.value.flat())

const copied = ref(false)
let copiedTimeout: ReturnType<typeof setTimeout> | undefined

async function copyAll() {
  try {
    await navigator.clipboard.writeText(moves.value.join(' '))
  } catch {
    return
  }
  copied.value = true
  clearTimeout(copiedTimeout)
  copiedTimeout = setTimeout(() => (copied.value = false), 1500)
}

onBeforeUnmount(() => clearTimeout(copiedTimeout))

function onCopy(event: ClipboardEvent) {
  const text = window.getSelection()?.toString()
  if (!text || !event.clipboardData) return
  event.clipboardData.setData('text/plain', text.trim().split(/\s+/).join(' '))
  event.preventDefault()
}
</script>
<i18n src="./Scramble.i18n.json"></i18n>
