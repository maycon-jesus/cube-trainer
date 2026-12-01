<script setup lang="ts">
import { useTrainingPlaylistsStore, type TrainingPlaylist } from '~/stores/db/trainingPlaylists';
import { useCustomTimerStore } from '~/stores/customTimer';
import { useApiGetPuzzles } from '~/composables/api/useApiGetPuzzles';
import { useApiGetPuzzleTrainingSets } from '~/composables/api/useApiGetPuzzleTrainingSets';

const { t } = useI18n()
const localePath = useLocalePath()

usePageSeo('training')

const { data: apiPuzzles } = await useApiGetPuzzles().useAsyncData()
const trainablePuzzles = (apiPuzzles.value ?? []).filter((puzzle) => puzzle.hasTrainingSets)

const trainingSetsApi = useApiGetPuzzleTrainingSets()
const setsByPuzzle: Record<string, TrainingSet[]> = {}
await Promise.all(trainablePuzzles.map(async (puzzle) => {
  const { data } = await trainingSetsApi.useAsyncData(puzzle.id)
  setsByPuzzle[puzzle.id] = data.value ?? []
}))

const playlistsStore = useTrainingPlaylistsStore()
const customTimerStore = useCustomTimerStore()
const apiGetAlgorithm = useApiGetAlgorithm()

const playlists = ref<TrainingPlaylist[]>([])
const dialogOpen = ref(false)
const editTarget = ref<TrainingPlaylist | null>(null)
const deleteTarget = ref<TrainingPlaylist | null>(null)
const deleting = ref(false)

async function refreshPlaylists() {
  playlists.value = await playlistsStore.getAll()
}

onMounted(refreshPlaylists)

function openCreate() {
  editTarget.value = null
  dialogOpen.value = true
}

function openEdit(playlist: TrainingPlaylist) {
  editTarget.value = playlist
  dialogOpen.value = true
}

async function trainPlaylist(playlist: TrainingPlaylist) {
  customTimerStore.useTrainingSetDefault(playlist.puzzleId)
  for (const trainingCase of playlist.trainingCases) {
    const algorithm = await apiGetAlgorithm.$fetch(playlist.puzzleId, trainingCase.algorithmId)
    if (algorithm) customTimerStore.addAlgorithmToTrainingSet(algorithm)
  }
  navigateTo(localePath({ name: 'training-timer' }))
}

async function confirmDelete() {
  if (!deleteTarget.value?.id) return
  deleting.value = true
  await playlistsStore.remove(deleteTarget.value.id)
  deleting.value = false
  deleteTarget.value = null
  await refreshPlaylists()
}

// Nome e descrição já vêm traduzidos da API.
function setItems(puzzleId: string) {
  return (setsByPuzzle[puzzleId] ?? []).map((set) => ({
    title: set.name,
    puzzleId: set.puzzleId,
    value: set.id,
    imageUrl: set.imageUrl || undefined,
    path: localePath(`/training/${puzzleId}/${set.id}`),
    meta: set.description || undefined,
    badge: t('training.caseCount', set.algorithmCount),
    badgeIcon: 'i-mdi-view-grid-outline',
  }))
}
</script>

<template>
  <div class="mx-auto flex w-full max-w-7xl flex-col gap-10">
    <UPageHeader :title="t('training.title')" :description="t('training.subtitle')" class="py-0 border-none" />

    <section class="flex flex-col gap-4">
      <div class="flex flex-wrap items-center gap-3">
        <h2 class="text-2xl font-bold text-highlighted">{{ t('training.playlists.title') }}</h2>
        <UButton :label="t('training.playlists.create')" icon="i-mdi-playlist-plus" class="ms-auto rounded-full"
          @click="openCreate" />
      </div>

      <div v-if="playlists.length" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <TrainingPlaylistCard v-for="playlist in playlists" :key="playlist.id" :playlist="playlist"
          @train="trainPlaylist" @edit="openEdit" @delete="deleteTarget = $event" />
      </div>

      <UEmpty v-else :title="t('training.playlists.empty')" icon="i-mdi-playlist-music-outline" />
    </section>

    <section v-for="puzzle in trainablePuzzles" :key="puzzle.id" class="flex flex-col gap-4">
      <div class="flex items-center gap-3">
        <span class="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring ring-primary/20">
          <IconPuzzle :puzzle-id="puzzle.id" class="size-6" />
        </span>
        <h2 class="text-2xl font-bold text-highlighted">{{ puzzle.name }}</h2>
        <UButton :label="t('training.viewAll')" trailing-icon="i-mdi-arrow-right" color="neutral" variant="link"
          class="ms-auto" :to="localePath(`/training/${puzzle.id}`)" />
      </div>

      <TrainingPuzzleSelector :items="setItems(puzzle.id)" />
    </section>

    <TrainingPlaylistDialog v-model="dialogOpen" :playlist="editTarget" @saved="refreshPlaylists" />

    <UModal :open="!!deleteTarget" :title="t('training.playlists.deleteConfirmTitle')"
      :description="t('training.playlists.deleteConfirmText', { name: deleteTarget?.name ?? '' })"
      :ui="{ footer: 'justify-end' }" @update:open="deleteTarget = null">
      <template #footer>
        <UButton :label="t('training.playlists.cancel')" color="neutral" variant="ghost" :disabled="deleting"
          @click="deleteTarget = null" />
        <UButton :label="t('training.playlists.delete')" color="error" icon="i-mdi-delete-outline" :loading="deleting"
          @click="confirmDelete" />
      </template>
    </UModal>
  </div>
</template>
