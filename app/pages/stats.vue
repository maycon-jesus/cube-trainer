<template>
    <div class="flex flex-col gap-4">
        <UPageHeader :title="t('title')" :description="t('subtitle')" class="mb-2 py-0 border-none" />

        <div class="grid gap-3 sm:grid-cols-3">
            <SolveTypeSelector v-model="type" show-all-option />
            <SessionSelector v-model="sessionId" show-all-option />
            <PuzzleSelector v-model="puzzle" show-all-option />
        </div>

        <StatsKpiRow :solves="solves" />
        <StatsTimeSpent :solves="solves" />

        <div class="grid gap-4 lg:grid-cols-2">
            <StatsBestAverages :solves="solves" />
            <StatsStreakTracker :solves="solves" />
        </div>

        <StatsTimeOfDay :solves="solves" />

        <div class="grid gap-4 md:grid-cols-3">
            <StatsPerformanceOverTime :solves="solves" class="md:col-span-2" />
            <StatsDistribution :solves="solves" />
        </div>

        <StatsSolvesByPuzzle :solves="solvesAllPuzzles" />
        <StatsPracticeCalendar :solves="solves" />
        <StatsPersonalBestJourney :solves="solves" />

        <DonateCard :solve-count="totalSolveCount" class="mt-4" />
    </div>
</template>

<script setup lang="ts">
import { useConfigStore } from '~/stores/db/config'
import { useSolvesStore, type Solve, type SolvesFilter, type Type } from '~/stores/db/solves'
import PuzzleSelector from '~/components/session/PuzzleSelector.vue'
import SessionSelector from '~/components/session/SessionSelector.vue'
import SolveTypeSelector from '~/components/solve/TypeSelector.vue'

const { t } = useI18n()
const config = useConfigStore()
const solvesStore = useSolvesStore()

usePageSeo('stats')

const MAX_SOLVES = 10000

const type = ref<Type | typeof ALL_TYPES>(ALL_TYPES)
const puzzle = ref<string>(config.puzzle || ALL_PUZZLES)
const sessionId = ref<string>(config.sessionId || ALL_SESSIONS)

// Keep selectors in sync once the persisted config finishes loading.
watch(() => config.puzzle, (value) => {
    if (value) puzzle.value = value
})
watch(() => config.sessionId, (value) => {
    if (value) sessionId.value = value
})

const filter = computed<SolvesFilter>(() => ({
    type: type.value === ALL_TYPES ? undefined : type.value,
    sessionId: sessionId.value === ALL_SESSIONS ? undefined : sessionId.value,
    puzzleId: puzzle.value === ALL_PUZZLES ? undefined : puzzle.value,
}))

const solves = ref<Solve[]>([])
// Puzzle breakdown ignores the puzzle filter, otherwise it would show a single bar.
const solvesAllPuzzles = ref<Solve[]>([])

let solvesRequest = 0

async function loadSolves() {
    if (!import.meta.client) return
    const request = ++solvesRequest
    const currentFilter = filter.value
    const result = await solvesStore.getAllWithFilter({ ...currentFilter, page: 1, pageSize: MAX_SOLVES })
    // Ignore stale responses when the filter changed while this one was loading.
    if (request !== solvesRequest) return
    solves.value = result.sort((a, b) => b.createdAt - a.createdAt)

    if (currentFilter.puzzleId === undefined) {
        solvesAllPuzzles.value = solves.value
        return
    }
    const allPuzzles = await solvesStore.getAllWithFilter({
        ...currentFilter,
        puzzleId: undefined,
        page: 1,
        pageSize: MAX_SOLVES,
    })
    if (request !== solvesRequest) return
    solvesAllPuzzles.value = allPuzzles.sort((a, b) => b.createdAt - a.createdAt)
}

// Lifetime total (ignores filters) for the support card.
const totalSolveCount = ref(0)

watch(filter, loadSolves)
onMounted(async () => {
    loadSolves()
    totalSolveCount.value = await solvesStore.countWithFilter({})
})
</script>


<i18n src="./stats.i18n.json"></i18n>