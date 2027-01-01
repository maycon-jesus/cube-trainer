<script setup lang="ts">
import { useTrainingPlaylistsStore, type TrainingPlaylist } from '~/stores/db/trainingPlaylists';
import { useCustomTimerStore } from '~/stores/customTimer';
import { useApiGetPuzzles } from '~/composables/api/useApiGetPuzzles';

const { t } = useI18n()
const localePath = useLocalePath()

usePageSeo('training', { t })

const { data: apiPuzzles } = await useApiGetPuzzles().useAsyncData()
const puzzleGroups = computed(() => {
  const trainable = (apiPuzzles.value ?? []).filter((puzzle) => puzzle.hasTrainingSets)
  return [
    { id: 'official', label: t('training.official'), puzzles: trainable.filter((puzzle) => puzzle.isWcaOfficial) },
    { id: 'unofficial', label: t('training.unofficial'), puzzles: trainable.filter((puzzle) => !puzzle.isWcaOfficial) },
  ].filter((group) => group.puzzles.length > 0)
})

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
</script>

<template>
  <div class="mx-auto flex w-full max-w-7xl flex-col gap-10">
    <UPageHeader :title="t('training.title')" :description="t('training.subtitle')" class="py-0 border-none">
      <template #links>
        <UButton :label="t('training.playlists.create')" icon="i-mdi-playlist-plus" color="neutral" variant="subtle"
          @click="openCreate" />
      </template>
    </UPageHeader>

    <section v-if="playlists.length" class="flex flex-col gap-4">
      <h2 class="text-xl font-bold text-highlighted">{{ t('training.playlists.title') }}</h2>
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <TrainingPlaylistCard v-for="playlist in playlists" :key="playlist.id" :playlist="playlist"
          @train="trainPlaylist" @edit="openEdit" @delete="deleteTarget = $event" />
      </div>
    </section>

    <section v-for="group in puzzleGroups" :key="group.id" class="flex flex-col gap-4">
      <h2 class="text-xl font-bold text-highlighted">{{ group.label }}</h2>
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 xl:grid-cols-6">
        <TrainingPuzzleCard v-for="puzzle in group.puzzles" :key="puzzle.id" :puzzle-id="puzzle.id"
          :name="puzzle.name" :set-count="puzzle.trainingSetCount" :case-count="puzzle.trainingCaseCount"
          :to="localePath(`/training/${puzzle.id}`)" />
      </div>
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

<i18n src="./index.i18n.json"></i18n>
