<template>
  <UModal v-model:open="model" :title="isEdit ? t('training.playlists.edit') : t('training.playlists.create')"
    :ui="{ content: 'sm:max-w-3xl', footer: 'justify-end' }" scrollable>
    <template #body>
      <div class="flex flex-col gap-4">
        <div class="grid gap-4 sm:grid-cols-12">
          <UFormField :label="t('training.playlists.nameLabel')" class="sm:col-span-7">
            <UInput v-model="name" autofocus class="w-full" />
          </UFormField>
          <UFormField :label="t('training.playlists.puzzleLabel')" class="sm:col-span-5">
            <USelect :model-value="puzzleId" :items="puzzleItems" :disabled="puzzleItems.length <= 1" class="w-full"
              @update:model-value="onPuzzleIdChange" />
          </UFormField>
        </div>

        <template v-if="trainingSets?.length">
          <div class="flex items-center justify-between text-sm">
            <span class="font-medium">{{ t('training.playlists.selectAlgorithms') }}</span>
            <span class="text-muted">{{ t('training.playlists.selectedCount', selectedCount) }}</span>
          </div>

          <UAccordion type="multiple" :items="accordionItems">
            <template #default="{ item }">
              <div class="flex flex-1 items-center gap-2">
                <UCheckbox :model-value="checkboxState(item.set)" @click.stop @update:model-value="toggleSet(item.set)" />
                <span class="font-medium">{{ item.set.name }}</span>
                <span class="ms-auto me-2 text-xs text-muted">{{ countInSet(item.set) }}/{{ item.set.algorithmCount }}</span>
              </div>
            </template>
            <template #content="{ item }">
              <div class="grid grid-cols-3 gap-2 pb-3 sm:grid-cols-4 md:grid-cols-6">
                <button v-for="alg in getSetAlgorithms(item.set)" :key="alg.id" type="button"
                  class="relative flex w-full cursor-pointer flex-col items-center gap-1 rounded-md p-2 ring transition"
                  :class="isSelected(item.set.id, alg.id) ? 'bg-primary/10 ring-primary' : 'bg-elevated/30 ring-default hover:ring-primary/50'"
                  @click="toggleAlgorithm(item.set.id, alg.id)">
                  <NuxtImg :src="alg.imageUrl" :alt="alg.name" width="64" height="64" class="rounded-md" />
                  <span class="text-center text-xs leading-tight break-words">{{ alg.name }}</span>
                  <UIcon v-if="isSelected(item.set.id, alg.id)" name="i-mdi-check-circle"
                    class="absolute top-1 right-1 size-4.5 text-primary" />
                </button>
              </div>
            </template>
          </UAccordion>
        </template>
      </div>
    </template>

    <template #footer>
      <UButton :label="t('training.playlists.cancel')" color="neutral" variant="ghost" :disabled="saving"
        @click="model = false" />
      <UButton :label="isEdit ? t('training.playlists.saveChanges') : t('training.playlists.save')" :loading="saving"
        :disabled="!canSave" @click="save" />
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { useTrainingPlaylistsStore, type TrainingCase, type TrainingPlaylist } from '~/stores/db/trainingPlaylists';

const model = defineModel<boolean>()
const props = defineProps<{
  playlist?: TrainingPlaylist | null
  preset?: { puzzleId: string, trainingCases: TrainingCase[] } | null
}>()
const emit = defineEmits<{ (e: 'saved'): void }>()

const { t } = useI18n()
const playlistsStore = useTrainingPlaylistsStore()

const { data: puzzles } = await useApiGetPuzzles().useAsyncData()

const puzzleItems = computed(() => {
  return puzzles.value?.filter(p => p.hasTrainingSets).map(p => {
    return {
      label: p.name,
      value: p.id
    }
  }) ?? []
})

const isEdit = computed(() => !!props.playlist)

const name = ref('')
const puzzleId = ref<string>(puzzleItems.value[0]?.value ?? '')
const selectedKeys = ref<Set<string>>(new Set())
const saving = ref(false)

const { data: trainingSets } = await useApiGetPuzzleTrainingSets().useAsyncData(puzzleId)
const apiGetSetAlgs = useApiGetPuzzleTrainingSetAlgorithms()

const trainingSetsKey = computed(() => {
  return "playlist-dialog-" + trainingSets.value?.map(t => t.id).join("-")
})
const { data: trainingSetsAlgorithms } = useAsyncData(trainingSetsKey, async () => {
  const sets: Map<string, TrainingSetAlgorithm[]> = new Map()
  if (!trainingSets.value) return sets

  for (const set of trainingSets.value) {
    const algs = await apiGetSetAlgs.$fetch(puzzleId.value, set.id)
    sets.set(set.id, algs)
  }
  return sets
}, {
  watch: [trainingSets]
})

const selectedCount = computed(() => selectedKeys.value.size)
const canSave = computed(() => !!name.value.trim() && selectedCount.value > 0)

const key = (setId: string, algorithmId: string) => `${setId}::${algorithmId}`
const isSelected = (setId: string, algorithmId: string) => selectedKeys.value.has(key(setId, algorithmId))

function getSetAlgorithms(set: TrainingSet): TrainingSetAlgorithm[] {
  const algs = trainingSetsAlgorithms.value?.get(set.id)
  return algs || []
}

function countInSet(set: TrainingSet) {
  const algs = getSetAlgorithms(set)
  if (!algs) return 0
  return algs.filter((a) => isSelected(set.id, a.id)).length
}

function setAllSelected(set: TrainingSet) {
  return set.algorithmCount > 0 && countInSet(set) === set.algorithmCount
}

function setPartiallySelected(set: TrainingSet) {
  const count = countInSet(set)
  return count > 0 && count < set.algorithmCount
}

function checkboxState(set: TrainingSet): boolean | 'indeterminate' {
  if (setAllSelected(set)) return true
  return setPartiallySelected(set) ? 'indeterminate' : false
}

const accordionItems = computed(() => (trainingSets.value ?? []).map((set) => ({ value: set.id, set })))

function toggleAlgorithm(setId: string, algorithmId: string) {
  const next = new Set(selectedKeys.value)
  const k = key(setId, algorithmId)
  if (next.has(k)) next.delete(k)
  else next.add(k)
  selectedKeys.value = next
}

function toggleSet(set: TrainingSet) {
  const next = new Set(selectedKeys.value)
  const algs = getSetAlgorithms(set)

  if (setAllSelected(set)) {
    for (const a of algs) next.delete(key(set.id, a.id))
  } else {
    for (const a of algs) next.add(key(set.id, a.id))
  }
  selectedKeys.value = next
}

function hydrate() {
  if (props.playlist) {
    name.value = props.playlist.name
    puzzleId.value = props.playlist.puzzleId
    selectedKeys.value = new Set(
      props.playlist.trainingCases.map((c) => key(c.setId, c.algorithmId)),
    )
  } else if (props.preset) {
    name.value = ''
    puzzleId.value = props.preset.puzzleId
    selectedKeys.value = new Set(
      props.preset.trainingCases.map((c) => key(c.setId, c.algorithmId)),
    )
  } else {
    name.value = ''
    puzzleId.value = puzzleItems.value[0]?.value ?? ''
    selectedKeys.value = new Set()
  }
}

async function save() {
  if (!canSave.value) return
  saving.value = true
  const trainingCases: TrainingCase[] = [...selectedKeys.value].map((k) => {
    const [setId, algorithmId] = k.split('::')
    return { setId: setId!, algorithmId: algorithmId! }
  })
  if (props.playlist != null) {
    await playlistsStore.update({ ...props.playlist, name: name.value.trim(), puzzleId: puzzleId.value, trainingCases })
  } else {
    await playlistsStore.add({ name: name.value.trim(), puzzleId: puzzleId.value, trainingCases })
  }
  saving.value = false
  model.value = false
  emit('saved')
}

function onPuzzleIdChange(value: string) {
  selectedKeys.value = new Set()
  puzzleId.value = value
}

watch(model, (open) => {
  if (open) hydrate()
})
</script>

<i18n src="./PlaylistDialog.i18n.json"></i18n>
