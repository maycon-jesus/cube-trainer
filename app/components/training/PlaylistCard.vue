<template>
  <UCard class="transition hover:-translate-y-0.5 hover:shadow-lg hover:ring-primary/50"
    :ui="{ root: 'flex flex-col', body: 'flex flex-1 flex-col gap-4 p-4 sm:p-4' }">
    <div class="flex items-center gap-3">
      <span class="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring ring-primary/20">
        <IconPuzzle :puzzle-id="props.playlist.puzzleId" class="size-6" />
      </span>
      <div class="min-w-0 flex-1">
        <h3 class="truncate font-bold text-highlighted">{{ playlist.name }}</h3>
        <span class="text-sm text-muted">{{ puzzle?.name }}</span>
      </div>
    </div>

    <UBadge :label="t('training.caseCount', playlist.trainingCases.length)" icon="i-mdi-view-grid-outline"
      color="neutral" variant="subtle" class="self-start" />

    <div class="mt-auto flex items-center justify-end gap-2">
      <UButton icon="i-mdi-pencil-outline" color="neutral" variant="ghost" :aria-label="t('training.playlists.edit')"
        @click="$emit('edit', playlist)" />
      <UButton icon="i-mdi-delete-outline" color="error" variant="ghost" :aria-label="t('training.playlists.delete')"
        @click="$emit('delete', playlist)" />
      <UButton :label="t('training.train')" icon="i-mdi-play" class="rounded-full" @click="$emit('train', playlist)" />
    </div>
  </UCard>
</template>

<script setup lang="ts">
import type { TrainingPlaylist } from '~/stores/db/trainingPlaylists';

const { t } = useI18n()

const props = defineProps<{
  playlist: TrainingPlaylist
}>()

defineEmits<{
  (e: 'train' | 'edit' | 'delete', playlist: TrainingPlaylist): void
}>()

const { data: puzzle } = await useApiGetPuzzle().useAsyncData(props.playlist.puzzleId)
</script>
