<template>
  <NuxtLink :to="props.to" class="group block rounded-lg focus-visible:outline-2 focus-visible:outline-primary">
    <UCard class="h-full transition group-hover:-translate-y-0.5 group-hover:shadow-lg group-hover:ring-primary/50"
      :ui="{ body: 'flex flex-col items-center gap-3 p-4 text-center sm:p-5' }">
      <IconPuzzle :puzzle-id="props.puzzleId"
        class="size-14 text-muted transition-colors group-hover:text-primary" />
      <div class="w-full min-w-0">
        <h3 class="truncate font-bold text-highlighted">{{ props.name }}</h3>
        <p class="text-sm text-muted">{{ t('training.sets', props.setCount) }}</p>
        <p class="text-sm text-muted">{{ t('training.caseCount', props.caseCount) }}</p>
      </div>
    </UCard>
  </NuxtLink>
</template>

<script setup lang="ts">
const { t } = useI18n()

const props = defineProps<{
  puzzleId: string
  name: string
  setCount: number
  caseCount: number
  to: string
}>()
</script>

<i18n src="./PuzzleCard.i18n.json"></i18n>
