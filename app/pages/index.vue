<template>
  <div>
    <Jsonld />
    <TimerLayout>
      <template #selector>
        <TimerSessionPuzzleSelector />
      </template>
      <template #stats>
        <TimerStats :solves="solves" />
      </template>
      <template #solves>
        <TimerSolves :solves="solves.slice(0, 12)" :session-id="configStore.sessionId" :puzzle="configStore.puzzle"
          :type="'normal'" @solves-updated="refrehSolves()" />
      </template>
      <template v-if="scramble" #scramble>
        <TimerScramble :scramble="scramble" :cube-definition="cubeDefinition" @refresh="newScramble()" />
      </template>
      <template #timer>
        <Timer :scramble="scramble" :class="{ 'fixed inset-0 z-50 rounded-none ring-8 ring-primary': started }"
          :last-solve="solves[0] ?? undefined" :session-id="configStore.sessionId" :type="'normal'"
          :puzzle="configStore.puzzle" @solve="resolved" @penalty="setLastPenalty" @delete="deleteLast"
          @start="started = true" @stop="started = false" />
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
  </div>
</template>

<script setup lang="ts">
import { useConfigStore } from '~/stores/db/config'
import { useSolvesStore, type Solve } from '~/stores/db/solves'
import { puzzlesDefinition } from '~~/lib/puzzle/puzzlesDefinition'

const solvesStore = useSolvesStore()
const configStore = useConfigStore()

usePageSeo('index', { suffix: false })

const { add } = solvesStore
const solves = ref<Solve[]>([])
const started = ref(false)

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