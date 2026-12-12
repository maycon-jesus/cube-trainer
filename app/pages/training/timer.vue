<template>
  <TimerLayout>
    <template #selector>
      <CustomCard :title="trainingSetName" :subtitle="trainingSetDescription">
        <SessionSelector v-model="configStore.sessionId" />
        <TrainingCurrentCase v-if="currentAlgorithm && configStore.timerSettings.showTrainingCase"
          :algorithm="currentAlgorithm" class="mt-4" />
        <TrainingCaseWeights v-if="isWeightedMode(configStore.timerSettings.trainingSelection)"
          :cases="customTimerStore.algorithms" :solves="solves" :mode="configStore.timerSettings.trainingSelection"
          :current-id="currentAlgorithm?.id" class="mt-4" />
      </CustomCard>
    </template>
    <template #stats>
      <TimerStats :solves="solves" />
    </template>
    <template #solves="{ options }">
      <TimerSolves :solves="solves.slice(0, options.solvesCount)" :session-id="configStore.sessionId" :puzzle="puzzle"
        :type="'training'" :training-algorithm-id="currentAlgorithm?.id" @solves-updated="refreshSolves()" />
    </template>
    <template v-if="scramble" #scramble>
      <TimerScramble :scramble="scramble" :cube-definition="cubeDefinition" @refresh="newScramble()" />
    </template>
    <template #timer="{ editing }">
      <Timer :scramble="scramble"
        :last-solve="solves[0] ?? undefined" :session-id="configStore.sessionId" :type="'training'" :puzzle="puzzle"
        :training-algorithm-id="currentAlgorithm?.id" :disabled="editing" @solve="resolved" @penalty="setLastPenalty"
        @delete="deleteLast">
        <template v-if="currentAlgorithm && configStore.timerSettings.showTrainingCase" #fullscreen>
          <TrainingCurrentCase :algorithm="currentAlgorithm" compact
            :hide-solutions="!configStore.timerSettings.showTrainingSolution" />
        </template>
      </Timer>
    </template>
    <template v-if="cubeDefinition?.createEngine" #preview="{ options }">
      <TimerPreview :scramble="scramble" :cube-definition="cubeDefinition" :size="options.previewSize" />
    </template>
  </TimerLayout>
</template>

<script setup lang="ts">
import { useConfigStore } from '~/stores/db/config'
import { useCustomTimerStore } from '~/stores/customTimer'
import { useSolvesStore, type Solve } from '~/stores/db/solves'
import { puzzlesDefinition } from '~~/lib/puzzle/puzzlesDefinition'
import { createTrainingSelectionState, isWeightedMode, pickTrainingCase } from '~/utils/trainingSelection'

const solvesStore = useSolvesStore()
const configStore = useConfigStore()
const customTimerStore = useCustomTimerStore()
const localePath = useLocalePath()

usePageSeo('index', { suffix: false })

const { add } = solvesStore
/** Solves loaded: the selection modes replay this history (a short cut-off would make old cases look unseen). */
const SOLVES_PAGE_SIZE = 20000
/**
 * Latest training solves of the set in this session, newest first. Loaded once
 * and then kept in step locally instead of re-read after each solve.
 */
const solves = ref<Solve[]>([])

// --- Training set (predefined scrambles) ----------------------------------
const trainingSet = computed(() => customTimerStore.trainingSet)
const puzzle = computed(() => customTimerStore.puzzle ?? '')
const cubeDefinition = computed(() => puzzlesDefinition[puzzle.value])

const currentAlgorithm = ref<TrainingSetAlgorithm | null>(null)
const scramble = ref('')

// Selection state (shuffle queue) lives here: it restarts with the training set.
let selectionState = createTrainingSelectionState()

// Pick the next case with the configured selection mode and build its setup scramble.
// The API exposes the algorithm moves in `solves`; the puzzle definition turns them into a setup.
// Weighted modes read `solves`, so update them before calling this.
async function newScramble() {
  const algorithms = customTimerStore.algorithms
  const generateAlgorithmSetup = cubeDefinition.value?.generateAlgorithmSetup
  const algorithm = pickTrainingCase(
    algorithms,
    solves.value,
    configStore.timerSettings.trainingSelection,
    selectionState,
    currentAlgorithm.value?.id,
  )
  if (!algorithm || !generateAlgorithmSetup || algorithm.solves.length === 0) {
    currentAlgorithm.value = null
    scramble.value = ''
    return
  }
  currentAlgorithm.value = algorithm
  scramble.value = await generateAlgorithmSetup(algorithm.solves[0]!)
}

onBeforeMount(async () => {
  // Guard: this screen only makes sense with a training set loaded.
  if (customTimerStore.algorithms.length === 0) {
    await navigateTo(localePath({ name: 'training' }))
    return
  }
  await refreshSolves()
  await newScramble()
})

async function resolved(solve: Omit<Solve, 'id'>) {
  const id = await add(solve)
  solves.value = [{ ...solve, id }, ...solves.value]
  await newScramble()
}

async function setLastPenalty(penalty: Solve['penalty']) {
  const last = solves.value[0]
  if (!last) return
  const updated = { ...last, penalty }
  await solvesStore.update(updated)
  solves.value = [updated, ...solves.value.slice(1)]
}

async function deleteLast() {
  const last = solves.value[0]
  if (last?.id === undefined) return
  await solvesStore.remove(last.id)
  solves.value = solves.value.slice(1)
}

let solvesRequest = 0

async function refreshSolves() {
  const request = ++solvesRequest
  const sessionId = configStore.sessionId
  const puzzleId = puzzle.value
  // Config not loaded yet: an empty filter would scan solves from every session/puzzle.
  if (!sessionId || !puzzleId) {
    solves.value = []
    return
  }
  const trainingAlgorithmIds = customTimerStore.algorithms.map((algorithm) => algorithm.id)
  const result = await solvesStore.getAllWithFilter({
    type: 'training',
    sessionId,
    puzzleId,
    trainingAlgorithmIds,
    pageSize: SOLVES_PAGE_SIZE,
    page: 1,
  })
  // Ignore stale responses when session/puzzle changed while this one was loading.
  if (request === solvesRequest) solves.value = result
}

watch([() => configStore.sessionId, () => trainingSet.value?.id], async () => {
  selectionState = createTrainingSelectionState()
  await refreshSolves()
  await newScramble()
})

// Switching mode starts a fresh shuffle round and draws the next case with the new mode.
watch(() => configStore.timerSettings.trainingSelection, async () => {
  selectionState = createTrainingSelectionState()
  await newScramble()
})

const trainingSetName = computed(() => trainingSet.value?.name ?? '')
const trainingSetDescription = computed(() => trainingSet.value?.description || undefined)
</script>
