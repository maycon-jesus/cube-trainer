<template>
  <div class="flex flex-col gap-8">
    <StatsOverview :solves="solves" :total="total" variant="training" :selected="puzzle" @select="selectPuzzle" />

    <section ref="puzzleSection" class="flex scroll-mt-20 flex-col gap-4">
      <StatsPuzzlePicker v-model="puzzle" :counts="counts" training-only
        :description="t('puzzle.description.training', { count: puzzleSolves.length }, puzzleSolves.length)" />

      <template v-if="puzzleSolves.length">
        <StatsTrainingKpis :solves="puzzleSolves" :cases="cases" :total-cases="catalogLoading ? null : algorithms.length" />
        <StatsTrainingInsights :cases="cases" :algorithms="algorithms" />

        <div class="grid gap-4 lg:grid-cols-2">
          <StatsTrainingCoverage :puzzle-id="puzzle" :sets="sets" :algorithms="algorithms" :cases="cases"
            :loading="catalogLoading" />
          <StatsTrainingPace :solves="puzzleSolves" :cases="cases" />
        </div>

        <StatsTrainingCases :sets="sets" :algorithms="algorithms" :cases="cases" :loading="catalogLoading" />
      </template>

      <template v-else>
        <UCard>
          <UEmpty icon="i-mdi-school-outline" variant="naked" class="min-h-48" :title="t('puzzle.empty.title')"
            :description="t('puzzle.empty.training')"
            :actions="[{ label: t('puzzle.empty.goTraining'), icon: 'i-mdi-school-outline', to: localePath(`/training/${puzzle}`) }]" />
        </UCard>
        <StatsTrainingCoverage v-if="sets.length" :puzzle-id="puzzle" :sets="sets" :algorithms="algorithms" :cases="[]"
          :loading="catalogLoading" />
      </template>
    </section>
  </div>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'

const props = defineProps<{
  /** Training solves of every puzzle (already scoped to the chosen session). */
  solves: Solve[]
  /** All solves of this kind, when more exist than were loaded. */
  total?: number | null
}>()

const puzzle = defineModel<string>('puzzle', { required: true })

const { t, locale } = useI18n({ useScope: 'local' })
const localePath = useLocalePath()

const { counts, puzzleSolves } = useStatsPuzzle(puzzle, toRef(props, 'solves'), { trainingOnly: true })

// Catalog of the selected puzzle's training sets and their cases.
const setsApi = useApiGetPuzzleTrainingSets()
const algorithmsApi = useApiGetPuzzleTrainingSetAlgorithms()

const { data: setsData, status: setsStatus } = useAsyncData(
  computed(() => `stats-training-sets-${locale.value}-${puzzle.value}`),
  () => (puzzle.value ? setsApi.$fetch(puzzle.value) : Promise.resolve([])),
  { server: false, default: () => [] as TrainingSet[] },
)
// Guard against a stale response from the previously selected puzzle.
const sets = computed(() => (setsData.value ?? []).filter((s) => s.puzzleId === puzzle.value))

const { data: algorithmsData, status: algorithmsStatus } = useAsyncData(
  computed(() => `stats-training-algorithms-${locale.value}-${puzzle.value}-${sets.value.map((s) => s.id).join(',')}`),
  async () => (await Promise.all(sets.value.map((s) => algorithmsApi.$fetch(puzzle.value, s.id)))).flat(),
  { server: false, default: () => [] as TrainingSetAlgorithm[] },
)
const algorithms = computed(() => (algorithmsData.value ?? []).filter((a) => a.puzzleId === puzzle.value))

const catalogLoading = computed(() => setsStatus.value === 'pending' || algorithmsStatus.value === 'pending')

const cases = computed(() => caseStats(puzzleSolves.value))

const puzzleSection = useTemplateRef<HTMLElement>('puzzleSection')
function selectPuzzle(id: string) {
  puzzle.value = id
  puzzleSection.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
</script>

<i18n src="./TrainingTab.i18n.json"></i18n>
