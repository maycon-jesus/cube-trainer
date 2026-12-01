<template>
  <CustomCard :title="$t('timer.scramble.title')">
    <template #title-append>
      <div class="flex items-center gap-1">
        <UBadge v-if="moves.length" :label="String(moves.length)" color="neutral" variant="subtle" />
        <UButton icon="i-mdi-refresh" color="neutral" variant="ghost" size="sm" :aria-label="$t('actions.newScramble')"
          @click="emits('refresh')" />
      </div>
    </template>

    <div class="flex flex-col items-center gap-3 font-mono">
      <div v-for="(line, i) in lines" :key="i" class="flex flex-wrap justify-center gap-2">
        <UBadge v-for="(move, j) in line" :key="j" :label="move" color="neutral" variant="soft" size="xl"
          class="font-mono font-semibold hover:text-primary justify-center"
          :class="lines.length > 1 ? 'text-lg px-3 py-1.5 min-w-11' : 'text-xl px-3.5 py-2 min-w-13'" />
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
</script>
