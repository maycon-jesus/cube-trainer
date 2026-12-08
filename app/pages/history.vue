<template>
    <div class="flex flex-col gap-6">
        <UPageHeader :title="t('page.title')" :description="t('page.subtitle')" class="py-0 border-none" />

        <div class="grid gap-3 sm:grid-cols-3">
            <SolveTypeSelector v-model="type" show-all-option />
            <SessionSelector v-model="sessionId" show-all-option />
            <PuzzleSelector v-model="puzzle" show-all-option />
        </div>

        <CustomCard :title="t('page.solves')" :subtitle="t('page.count', { count: total }, total)">
            <template #title-append>
                <UButton icon="i-mdi-plus" variant="ghost" size="sm" :aria-label="t('timer.solves.add.action')"
                    @click="openAddModal = true" />
            </template>

            <ul v-if="rows.length" class="-mx-2 flex flex-col">
                <li v-for="{ solve, training, timestamp, puzzle: p } in rows" :key="solve.id"
                    class="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-elevated"
                    @click="openSolveDetails(solve)">
                    <UAvatar v-if="training?.imageUrl" :src="training.imageUrl" :alt="training.name" size="md"
                        class="rounded-md" />
                    <IconPuzzle v-else :puzzle-id="solve.puzzleId" class="size-8 shrink-0" />
                    <div class="min-w-0 flex-1">
                        <div class="font-medium tabular-nums"
                            :class="{ 'line-through text-muted': solve.penalty === 'dnf' }">
                            {{ formatSolve(solve) }}
                        </div>
                        <div class="flex flex-wrap items-center gap-2 text-sm text-muted">
                            <span>{{ p?.name ?? solve.puzzleId }}</span>
                            <span>·</span>
                            <span>{{ sessionName(solve.sessionId) }}</span>
                            <UBadge v-if="training" icon="i-mdi-school-outline" variant="subtle" size="sm"
                                :label="[training.set.name, training.name].filter(Boolean).join(' · ')" />
                        </div>
                    </div>
                    <div class="flex flex-col text-end text-xs leading-tight text-muted">
                        <span>{{ timestamp.date }}</span>
                        <span>{{ timestamp.time }}</span>
                    </div>
                </li>
            </ul>
            <UEmpty v-else :title="t('page.empty')" icon="i-mdi-history" variant="naked" />

            <div v-if="pageCount > 1" class="mt-4 flex justify-center">
                <UPagination v-model:page="page" :total="total" :items-per-page="PAGE_SIZE" :disabled="loading" />
            </div>
        </CustomCard>

        <LazySolveAddDialog v-model="openAddModal" editable :session-id="initialSessionId" :puzzle="initialPuzzle"
            type="normal" @added="onSolveAdded" />

        <LazySolveDetailsDialog v-if="modalSolve" v-model="openModalSolve" :solve="modalSolve" @set-penalty="setPenalty"
            @delete-solve="removeSolve" />
    </div>
</template>

<script setup lang="ts">
import { useSolvesStore, type Penalty, type Solve, type SolvesFilter, type Type } from '~/stores/db/solves'
import { useSessionsStore } from '~/stores/db/sessions'
import PuzzleSelector from '~/components/session/PuzzleSelector.vue'
import SessionSelector from '~/components/session/SessionSelector.vue'
import SolveTypeSelector from '~/components/solve/TypeSelector.vue'
import { useConfigStore } from '~/stores/db/config'
import type { TrainingSet, TrainingSetAlgorithm } from '~~/shared/types/trainingSet'

const { locale, t } = useI18n()
const solvesStore = useSolvesStore()
const sessionsStore = useSessionsStore()
const configStore = useConfigStore()
const getTrainingSets = useApiGetPuzzleTrainingSets()
const getTrainingSetAlgorithms = useApiGetPuzzleTrainingSetAlgorithms()

const sessionNames = computed(() => new Map(sessionsStore.sessions.map(s => [s.id, s.name])))

function sessionName(id: string) {
    return sessionNames.value.get(id) ?? t('page.unknownSession')
}

usePageSeo('history')

const PAGE_SIZE = 20

const type = ref<Type | typeof ALL_TYPES>(ALL_TYPES)
const sessionId = ref<string>(ALL_SESSIONS)
const puzzle = ref<string>(ALL_PUZZLES)

const page = ref(1)
const total = ref(0)
const solves = ref<Solve[]>([])
const loading = ref(false)

const pageCount = computed(() => Math.ceil(total.value / PAGE_SIZE))

const filter = computed<SolvesFilter>(() => ({
    type: type.value === ALL_TYPES ? undefined : type.value,
    sessionId: sessionId.value === ALL_SESSIONS ? undefined : sessionId.value,
    puzzleId: puzzle.value === ALL_PUZZLES ? undefined : puzzle.value,
}))

// Puzzles that have at least one training solve on the current page.
const trainingPuzzles = computed(() => [...new Set(
    solves.value
        .filter(({ type, trainingAlgorithmId }) => type === 'training' && trainingAlgorithmId)
        .map(({ puzzleId }) => puzzleId),
)].sort())

const trainingKey = computed(() =>
    `history-training-sets-${locale.value}-${trainingPuzzles.value.join(',')}`)

const { data: trainingIndex } = useAsyncData(trainingKey, async () => {
    const index: Record<string, TrainingSetAlgorithm & { set: TrainingSet }> = {}

    await Promise.all(trainingPuzzles.value.map(async (puzzle) => {
        const sets = await getTrainingSets.$fetch(puzzle).catch(() => [] as TrainingSet[])

        await Promise.all(sets.map(async (set) => {
            const algorithms = await getTrainingSetAlgorithms.$fetch(puzzle, set.id).catch(() => [] as TrainingSetAlgorithm[])
            for (const algorithm of algorithms) {
                index[`${puzzle}:${algorithm.id}`] = { ...algorithm, set }
            }
        }))
    }))

    return index
})

const { data: puzzles } = useApiGetPuzzles().useAsyncData()

const puzzleIndex = computed(() => new Map((puzzles.value ?? []).map(p => [p.id, p])))

function trainingOf(solve: Solve): (TrainingSetAlgorithm & { set: TrainingSet }) | null {
    if (solve.type !== 'training' || !solve.trainingAlgorithmId) return null
    return trainingIndex.value?.[`${solve.puzzleId}:${solve.trainingAlgorithmId}`] ?? null
}

const rows = computed(() => solves.value.map(solve => ({
    solve,
    training: trainingOf(solve),
    puzzle: puzzleIndex.value.get(solve.puzzleId),
    timestamp: formatTimestampParts(locale.value, solve.createdAt),
})))

let pageRequest = 0
let paginationRequest = 0

async function loadPage() {
    if (!import.meta.client) return
    const request = ++pageRequest
    loading.value = true
    try {
        const result = await solvesStore.getAllWithFilter({ ...filter.value, page: page.value, pageSize: PAGE_SIZE })
        // Ignore stale responses when filter/page changed while this one was loading.
        if (request !== pageRequest) return
        solves.value = result

        // The current page can disappear (e.g. after deleting the last solve on it).
        if (page.value > 1 && !solves.value.length) {
            page.value--
        }
    }
    finally {
        if (request === pageRequest) loading.value = false
    }
}

async function loadPagination() {
    const request = ++paginationRequest
    total.value = 0
    const count = await solvesStore.countWithFilter(filter.value)
    if (request === paginationRequest) total.value = count
}

watch(filter, async () => {
    if (page.value === 1) {
        await loadPage()
        await loadPagination()
    }
    else page.value = 1
})
watch(page, loadPage)
onMounted(async () => {
    await loadPage()
    await loadPagination()
})

// --- Add solve manually ----------------------------------------------------
const openAddModal = ref(false)
const initialSessionId = computed(() => sessionId.value === ALL_SESSIONS ? configStore.sessionId : sessionId.value)
const initialPuzzle = computed(() => puzzle.value === ALL_PUZZLES ? configStore.puzzle : puzzle.value)

async function onSolveAdded() {
    await loadPage()
    await loadPagination()
}

// --- Solve details ---------------------------------------------------------
const modalSolve = ref<Solve | null>(null)
const openModalSolve = ref(false)

function openSolveDetails(solve: Solve) {
    modalSolve.value = solve
    openModalSolve.value = true
}

async function setPenalty(solve: Solve, penalty: Penalty) {
    const nSolve = { ...solve, penalty: solve.penalty === penalty ? 'none' as Penalty : penalty }
    await solvesStore.update(nSolve)
    modalSolve.value = nSolve
    await loadPage()
}

async function removeSolve(solve: Solve) {
    if (solve.id !== undefined) await solvesStore.remove(solve.id)
    openModalSolve.value = false
    await loadPage()
}
</script>


<i18n src="./history.i18n.json"></i18n>