<template>
  <div>
    <TimerGeneralLayout>
      <template #selector>
        <TimerNormalSessionPuzzleSelector />
      </template>
      <template #stats>
        <TimerGeneralStats :solves="solves" />
      </template>
      <template #solves="{ options }">
        <TimerGeneralSolves :solves="solves.slice(0, options.solvesCount)" :session-id="configStore.sessionId"
          :puzzle="configStore.puzzle" :type="'normal'" @solves-updated="refrehSolves()" />
      </template>
      <template v-if="scramble" #scramble>
        <TimerGeneralScramble :scramble="scramble" :cube-definition="cubeDefinition" @refresh="newScramble()" />
      </template>
      <template #timer="{ editing }">
        <TimerGeneralTimer :scramble="scramble"
          :last-solve="solves[0] ?? undefined" :session-id="configStore.sessionId" :type="'normal'"
          :puzzle="configStore.puzzle" :disabled="editing" @solve="resolved" @penalty="setLastPenalty"
          @delete="deleteLast" />
      </template>
      <template v-if="cubeDefinition?.createEngine" #preview="{ options }">
        <TimerGeneralPreview :scramble="scramble" :cube-definition="cubeDefinition" :size="options.previewSize" />
      </template>
    </TimerGeneralLayout>
  </div>
</template>

<script setup lang="ts">
import { useConfigStore } from '~/stores/db/config'
import { useSolvesStore, type Solve } from '~/stores/db/solves'
import { puzzlesDefinition } from '~~/lib/puzzle/puzzlesDefinition'

const solvesStore = useSolvesStore()
const configStore = useConfigStore()

const { t } = useI18n()
usePageSeo('index', { t, suffix: false })
useJsonldIndex({ t })

const { add } = solvesStore
const solves = ref<Solve[]>([])

// --- Scramble -------------------------------------------------------------
const scramble = ref('')
const cubeDefinition = computed(() => puzzlesDefinition[configStore.puzzle])

let scrambleRequest = 0

async function newScramble() {
  const request = ++scrambleRequest
  const next = (await cubeDefinition.value?.generateScramble?.()) ?? ''
  if (request === scrambleRequest) scramble.value = next
}

onBeforeMount(async () => {
  newScramble()
  await refrehSolves()
})

async function resolved(solve: Omit<Solve, 'id'>) {
  await add(solve)
  newScramble()
  await refrehSolves()
}

async function setLastPenalty(penalty: Solve['penalty']) {
  const last = solves.value[0]
  if (!last) return
  await solvesStore.update({ ...last, penalty })
  await refrehSolves()
}

async function deleteLast() {
  const last = solves.value[0]
  if (last?.id !== undefined) await solvesStore.remove(last.id)
  await refrehSolves()
}

let solvesRequest = 0

async function refrehSolves() {
  const request = ++solvesRequest
  const { sessionId, puzzle } = configStore
  // Config not loaded yet: an empty filter would scan solves from every session/puzzle.
  if (!sessionId || !puzzle) {
    solves.value = []
    return
  }
  const result = await solvesStore.getAllWithFilter({
    type: 'normal',
    sessionId,
    puzzleId: puzzle,
    pageSize: 1000,
    page: 1,
  })
  // Ignore stale responses when session/puzzle changed while this one was loading.
  if (request === solvesRequest) solves.value = result
}

watch([() => configStore.puzzle, () => configStore.sessionId], async () => {
  newScramble()
  await refrehSolves()
})
</script>


<i18n src="./index.i18n.json"></i18n>