<template>
  <CustomCard :title="$t('timer.scramble.title')">
    <template #title-append>
      <div class="flex items-center gap-1">
        <UBadge v-if="moves.length" :label="String(moves.length)" color="neutral" variant="subtle" />
        <UButton icon="i-mdi-refresh" color="neutral" variant="ghost" size="sm" :aria-label="$t('actions.newScramble')"
          @click="emits('refresh')" />
      </div>
    </template>

    <div class="flex flex-col items-center gap-2 sm:gap-3 font-mono" @copy="onCopy">
      <div v-for="(line, i) in lines" :key="i" class="flex flex-wrap justify-center gap-1.5 sm:gap-2">
        <UBadge v-for="(move, j) in line" :key="j" :label="move" color="neutral" variant="soft" size="xl"
          class="font-mono font-semibold hover:text-primary justify-center"
          :class="lines.length > 1 ? 'text-base px-2.5 py-1 min-w-9 sm:text-lg sm:px-3 sm:py-1.5 sm:min-w-11' : 'text-lg px-3 py-1.5 min-w-11 sm:text-xl sm:px-3.5 sm:py-2 sm:min-w-13'" />
      </div>
    </div>
  </CustomCard>
</template>

<script setup lang="ts">
const props = defineProps<{
  scramble: string
}>()

const emits = defineEmits<{
  (e: 'refresh'): void
}>()

const lines = computed(() =>
  getScrambleLines(props.scramble).map((line) => line.split(/\s+/).filter(Boolean)),
)

const moves = computed(() => lines.value.flat())

function onCopy(event: ClipboardEvent) {
  const text = window.getSelection()?.toString()
  if (!text || !event.clipboardData) return
  event.clipboardData.setData('text/plain', text.trim().split(/\s+/).join(' '))
  event.preventDefault()
}
</script>