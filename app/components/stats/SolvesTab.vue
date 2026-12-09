<template>
  <div class="flex flex-col gap-8">
    <StatsOverview :solves="solves" :total="total" variant="solves" :selected="puzzle" @select="selectPuzzle" />

    <section ref="puzzleSection" class="flex scroll-mt-20 flex-col gap-4">
      <StatsPuzzlePicker v-model="puzzle" :counts="counts"
        :description="t('puzzle.description.solves', { count: puzzleSolves.length }, puzzleSolves.length)" />

      <template v-if="puzzleSolves.length">
        <StatsKpiRow :solves="puzzleSolves" />
        <StatsInsights :solves="puzzleSolves" />

        <h3 class="group-title">{{ t('groups.progress') }}</h3>
        <div class="grid gap-4 lg:grid-cols-3">
          <StatsPerformanceOverTime :solves="puzzleSolves" class="lg:col-span-2" />
          <StatsAverages :solves="puzzleSolves" />
        </div>

        <h3 class="group-title">{{ t('groups.consistency') }}</h3>
        <div class="grid gap-4 lg:grid-cols-2">
          <StatsDistribution :solves="puzzleSolves" />
          <StatsSubXGoal :solves="puzzleSolves" />
        </div>

        <h3 class="group-title">{{ t('groups.rhythm') }}</h3>
        <StatsRhythm :solves="puzzleSolves" />

        <h3 class="group-title">{{ t('groups.milestones') }}</h3>
        <StatsPersonalBestJourney :solves="puzzleSolves" />
      </template>

      <UCard v-else>
        <UEmpty icon="i-mdi-cube-outline" variant="naked" class="min-h-56" :title="t('puzzle.empty.title')"
          :description="t('puzzle.empty.solves')"
          :actions="[{ label: t('puzzle.empty.goTimer'), icon: 'i-mdi-timer-outline', to: localePath('/') }]" />
      </UCard>
    </section>
  </div>
</template>

<script setup lang="ts">
import type { Solve } from '~/stores/db/solves'

const props = defineProps<{
  /** Normal solves of every puzzle (already scoped to the chosen session). */
  solves: Solve[]
  /** All solves of this kind, when more exist than were loaded. */
  total?: number | null
}>()

const puzzle = defineModel<string>('puzzle', { required: true })

const { t } = useI18n({ useScope: 'local' })
const localePath = useLocalePath()

const { counts, puzzleSolves } = useStatsPuzzle(puzzle, toRef(props, 'solves'))

const puzzleSection = useTemplateRef<HTMLElement>('puzzleSection')
function selectPuzzle(id: string) {
  puzzle.value = id
  puzzleSection.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
</script>

<style scoped>
.group-title {
  font-size: var(--text-xs);
  font-weight: 600;
  letter-spacing: var(--tracking-widest);
  text-transform: uppercase;
  color: var(--ui-text-muted);
  margin-top: 0.5rem;
}
</style>

<i18n src="./SolvesTab.i18n.json"></i18n>
