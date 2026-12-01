<template>
  <UCard variant="subtle" :ui="{ body: 'p-3 sm:p-3 flex flex-col gap-2' }">
    <div class="flex items-center gap-2">
      <div class="flex-1">
        <div class="text-sm font-medium text-highlighted">{{ props.title }}</div>
        <div v-if="props.subtitle" class="text-xs text-muted">{{ props.subtitle }}</div>
      </div>
      <UButton :icon="copied ? 'i-mdi-check' : 'i-mdi-content-copy'" :color="copied ? 'success' : 'neutral'"
        variant="ghost" size="sm" :aria-label="t('patterns.copy')" @click="copy(props.moves)" />
    </div>

    <div class="flex flex-wrap gap-1">
      <UBadge v-for="(move, index) in moves" :key="index" :label="move" color="neutral" variant="soft"
        class="min-w-9 justify-center font-mono" />
    </div>
  </UCard>
</template>

<script setup lang="ts">
const { t } = useI18n()

const props = defineProps<{
  title: string
  subtitle?: string
  moves: string
}>()

const { copied, copy } = useCopyToClipboard()

const moves = computed(() => props.moves.trim().split(/\s+/).filter(Boolean))
</script>
