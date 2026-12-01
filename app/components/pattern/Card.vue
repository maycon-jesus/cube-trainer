<template>
  <UCard as="article" role="button" tabindex="0" :aria-label="pattern.name"
    class="group cursor-pointer transition hover:-translate-y-0.5 hover:shadow-lg hover:ring-primary/50"
    :ui="{ root: 'flex flex-col', header: 'relative flex justify-center bg-elevated/50 p-4 sm:p-4', body: 'flex flex-1 flex-col gap-2 p-4 sm:p-4' }"
    @click="$emit('details', pattern)" @keydown.enter.self.prevent="$emit('details', pattern)"
    @keydown.space.self.prevent="$emit('details', pattern)">
    <template #header>
      <NuxtImg :src="pattern.imageUrl" :alt="pattern.name" width="220" height="220" loading="lazy"
        class="h-auto w-full max-w-[220px] rounded-lg" />
      <UBadge :label="t('patterns.moveCount', moveCount)" icon="i-mdi-rotate-3d-variant" color="neutral"
        variant="outline" size="sm" class="absolute top-2.5 right-2.5 rounded-full backdrop-blur" />
    </template>

    <div class="flex items-center gap-2">
      <h3 class="font-bold text-highlighted">{{ pattern.name }}</h3>
      <UBadge :label="t(`patterns.difficulty.${pattern.difficulty}`)" :color="difficultyColor" variant="subtle"
        size="sm" class="ms-auto shrink-0" />
    </div>

    <p v-if="pattern.description" class="text-sm text-muted">{{ pattern.description }}</p>

    <div class="mt-auto flex items-center gap-1 pt-1">
      <code class="flex-1 rounded-md bg-primary/10 px-2 py-1 font-mono text-sm break-words">{{ pattern.algorithm }}</code>
      <UButton :icon="copied ? 'i-mdi-check' : 'i-mdi-content-copy'" :color="copied ? 'success' : 'neutral'"
        variant="ghost" size="sm" :aria-label="t('patterns.copy')" @click.stop="copy(pattern.algorithm)" />
    </div>
  </UCard>
</template>

<script setup lang="ts">
const { t } = useI18n()

const props = defineProps<{
  pattern: Pattern
}>()
defineEmits<{
  (e: 'details', pattern: Pattern): void
}>()

const { copied, copy } = useCopyToClipboard()

const moveCount = computed(() => countMoves(props.pattern.algorithm))

const difficultyColor = computed(() => patternDifficultyColor(props.pattern.difficulty))
</script>
