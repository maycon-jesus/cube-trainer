<template>
  <TimerLayout>
    <template #selector>
      <CustomCard :title="trainingSetName" :subtitle="trainingSetDescription">
        <SessionSelector v-model="configStore.sessionId" />
        <TrainingCurrentCase v-if="currentAlgorithm" :algorithm="currentAlgorithm" class="mt-4" />
      </CustomCard>
    </template>
    <template #stats>
      <TimerStats :solves="solves" />
    </template>
    <template #solves>
      <TimerSolves :solves="solves.slice(0, 12)" :session-id="configStore.sessionId" :puzzle="puzzle"
        :type="'training'" :training-algorithm-id="currentAlgorithm?.id" @solves-updated="refreshSolves()" />
    </template>
    <template v-if="scramble" #scramble>
      <TimerScramble :scramble="scramble" :cube-definition="cubeDefinition" @refresh="newScramble()" />
    </template>
    <template #timer>
      <Timer :scramble="scramble" :class="{ 'fixed inset-0 z-50 rounded-none ring-8 ring-primary': started }"
        :last-solve="solves[0] ?? undefined" :session-id="configStore.sessionId" :type="'training'" :puzzle="puzzle"
        :training-algorithm-id="currentAlgorithm?.id" @solve="resolved" @penalty="setLastPenalty"
        @delete="deleteLast" @start="started = true" @stop="started = false" />
    </template>
    <template v-if="cubeDefinition?.createEngine" #preview>
      <CustomCard :title="$t('timer.scramble.preview')">
        <div class="flex justify-center py-2">
          <ClientOnly>
            <ScrambleCube :scramble="scramble" :cube-definition="cubeDefinition" class="h-auto w-full max-w-[340px]" />
          </ClientOnly>
        </div>
      </CustomCard>
    </template>
  </TimerLayout>
</template>

<script setup lang="ts">
import { useConfigStore } from '~/stores/db/config'
import { useCustomTimerStore } from '~/stores/customTimer'
import { useSolvesStore, type Solve } from '~/stores/db/solves'
import { puzzlesDefinition } from '~~/lib/puzzle/puzzlesDefinition'

const solvesStore = useSolvesStore()
const configStore = useConfigStore()
const customTimerStore = useCustomTimerStore()
const localePath = useLocalePath()

usePageSeo('index', { suffix: false })

const { add } = solvesStore
const solves = ref<Solve[]>([])
const started = ref(false)

// --- Training set (predefined scrambles) ----------------------------------
const trainingSet = computed(() => customTimerStore.trainingSet)
const puzzle = computed(() => customTimerStore.puzzle ?? '')
const cubeDefinition = computed(() => puzzlesDefinition[puzzle.value])

const currentAlgorithm = ref<TrainingSetAlgorithm | null>(null)
const scramble = ref('')

// Pick a random algorithm from the training set and build its setup scramble.
// The API exposes the algorithm moves in `solves`; the puzzle definition turns them into a setup.
async function newScramble() {
  const algorithms = customTimerStore.algorithms
  const generateAlgorithmSetup = cubeDefinition.value?.generateAlgorithmSetup
  const algorithm = algorithms[Math.floor(Math.random() * algorithms.length)]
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
  await newScramble()
  await refreshSolves()
})

async function resolved(solve: Omit<Solve, 'id'>) {
  await add(solve)
  await newScramble()
  await refreshSolves()
}

async function setLastPenalty(penalty: Solve['penalty']) {
  const last = solves.value[0]
  if (!last) return
  await solvesStore.update({ ...last, penalty })
  await refreshSolves()
}

async function deleteLast() {
  const last = solves.value[0]
  if (last?.id !== undefined) await solvesStore.remove(last.id)
  await refreshSolves()
}

async function refreshSolves() {
  const trainingAlgorithmIds = customTimerStore.algorithms.map((algorithm) => algorithm.id)
  solves.value = await solvesStore.getAllWithFilter({
    type: 'training',
    sessionId: configStore.sessionId,
    puzzleId: puzzle.value,
    trainingAlgorithmIds,
    pageSize: 1000,
    page: 1,
  })
}

watch([() => configStore.sessionId, () => trainingSet.value?.id], async () => {
  await newScramble()
  await refreshSolves()
})

const trainingSetName = computed(() => trainingSet.value?.name ?? '')
const trainingSetDescription = computed(() => trainingSet.value?.description || undefined)
</script>
