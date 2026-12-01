<template>
  <section v-if="patterns?.length" class="flex flex-col gap-4">
    <div class="flex flex-wrap items-center gap-3">
      <span class="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring ring-primary/20">
        <IconPuzzle :puzzle-id="puzzle.id" class="size-6" />
      </span>
      <h2 class="text-2xl font-bold text-highlighted">{{ puzzle.name }}</h2>
      <span class="text-sm text-muted">{{ t('patterns.patternCount', patterns.length) }}</span>
      <UButton :label="t('patterns.viewAll')" trailing-icon="i-mdi-arrow-right" color="neutral" variant="link"
        class="ms-auto" :to="localePath(`/patterns/${puzzle.id}`)" />
    </div>

    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      <PatternCard v-for="pattern in previewPatterns" :key="pattern.id" :pattern="pattern"
        @details="emit('details', $event, puzzle.id)" />
    </div>
  </section>
</template>

<script setup lang="ts">
const PREVIEW_COUNT = 4

const props = defineProps<{
  puzzle: Puzzle
}>()

const emit = defineEmits<{
  details: [pattern: Pattern, puzzleId: string]
}>()

const { locale, t } = useI18n()
const localePath = useLocalePath()

const { data: patterns } = await useFetch<Pattern[]>(() => `/api/${locale.value}/puzzle/${props.puzzle.id}/patterns`)

const previewPatterns = computed(() => (patterns.value ?? []).slice(0, PREVIEW_COUNT))
</script>
