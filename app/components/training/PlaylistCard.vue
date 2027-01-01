<template>
  <UCard class="transition hover:ring-primary/50" :ui="{ body: 'flex items-center gap-3 p-3 sm:p-3' }">
    <CustomIconTile>
      <IconPuzzle :puzzle-id="props.playlist.puzzleId" class="size-6" />
    </CustomIconTile>
    <div class="min-w-0 flex-1">
      <h3 class="truncate font-bold text-highlighted">{{ playlist.name }}</h3>
      <p class="truncate text-sm text-muted">
        {{ puzzle?.name }} · {{ t('training.caseCount', playlist.trainingCases.length) }}
      </p>
    </div>
    <UButton icon="i-mdi-play" :aria-label="t('training.train')" @click="$emit('train', playlist)" />
    <UDropdownMenu :items="menuItems" :content="{ align: 'end' }">
      <UButton icon="i-mdi-dots-vertical" color="neutral" variant="ghost"
        :aria-label="t('training.playlists.moreActions')" />
    </UDropdownMenu>
  </UCard>
</template>

<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui';
import type { TrainingPlaylist } from '~/stores/db/trainingPlaylists';

const { t } = useI18n()

const props = defineProps<{
  playlist: TrainingPlaylist
}>()

const emit = defineEmits<{
  (e: 'train' | 'edit' | 'delete', playlist: TrainingPlaylist): void
}>()

const { data: puzzle } = await useApiGetPuzzle().useAsyncData(props.playlist.puzzleId)

const menuItems = computed<DropdownMenuItem[]>(() => [
  {
    label: t('training.playlists.edit'),
    icon: 'i-mdi-pencil-outline',
    onSelect: () => emit('edit', props.playlist),
  },
  {
    label: t('training.playlists.delete'),
    icon: 'i-mdi-delete-outline',
    color: 'error',
    onSelect: () => emit('delete', props.playlist),
  },
])
</script>

<i18n src="./PlaylistCard.i18n.json"></i18n>
