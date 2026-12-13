<template>
  <CustomImageCard :src="pattern.imageUrl" :alt="pattern.name" as="article" role="button" tabindex="0"
    :aria-label="pattern.name" class="cursor-pointer" @click="$emit('details', pattern)"
    @keydown.enter.self.prevent="$emit('details', pattern)" @keydown.space.self.prevent="$emit('details', pattern)">
    <template #image-overlay>
      <UBadge :label="t('patterns.moveCount', moveCount)" icon="i-mdi-rotate-3d-variant" color="neutral"
        variant="outline" size="sm" class="absolute top-2.5 right-2.5 rounded-full backdrop-blur" />
    </template>

    <div class="flex items-center gap-2">
      <h3 class="font-bold text-highlighted">{{ pattern.name }}</h3>
      <UBadge :label="t(`patterns.difficulty.${pattern.difficulty}`)" :color="difficultyColor" variant="subtle"
        size="sm" class="ms-auto shrink-0" />
    </div>

    <p v-if="pattern.description" class="text-sm text-muted">{{ pattern.description }}</p>

    <CustomAlgorithm :algorithm="pattern.algorithm" copyable size="sm" class="mt-auto pt-1" />
  </CustomImageCard>
</template>

<script setup lang="ts">
const { t } = useI18n()

const props = defineProps<{
  pattern: Pattern
}>()
defineEmits<{
  (e: 'details', pattern: Pattern): void
}>()

const moveCount = computed(() => countMoves(props.pattern.algorithm))

const difficultyColor = computed(() => patternDifficultyColor(props.pattern.difficulty))
</script>
