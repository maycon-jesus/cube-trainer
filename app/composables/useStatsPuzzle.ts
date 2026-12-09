import type { Ref } from 'vue'
import type { Solve } from '~/stores/db/solves'
import { useConfigStore } from '~/stores/db/config'

/**
 * Keeps the statistics page's puzzle section pointed at a valid puzzle.
 * When nothing (or an unavailable puzzle) is selected it picks, in order: the
 * puzzle selected in the timer if it has solves here, the most practiced one,
 * the timer's puzzle anyway, then the first available puzzle.
 */
export function useStatsPuzzle(model: Ref<string>, solves: Ref<Solve[]>, options: { trainingOnly?: boolean } = {}) {
  const config = useConfigStore()
  const { data: puzzles } = useApiGetPuzzles().useAsyncData()

  const counts = computed(() => {
    const map = new Map<string, number>()
    for (const solve of solves.value) map.set(solve.puzzleId, (map.get(solve.puzzleId) ?? 0) + 1)
    return map
  })

  const allowed = computed(() => puzzles.value
    ?.filter((p) => !options.trainingOnly || p.hasTrainingSets)
    .map((p) => p.id) ?? [])

  watchEffect(() => {
    const ids = allowed.value
    if (!ids.length) return
    if (model.value && ids.includes(model.value)) return

    const practiced = ids.filter((id) => (counts.value.get(id) ?? 0) > 0)
    const mostPracticed = practiced.sort((a, b) => counts.value.get(b)! - counts.value.get(a)!)[0]
    const preferred = config.puzzle && ids.includes(config.puzzle) ? config.puzzle : undefined

    model.value = (preferred && counts.value.get(preferred) ? preferred : undefined)
      ?? mostPracticed
      ?? preferred
      ?? ids[0]!
  })

  /** Solves of the selected puzzle, newest first (same order as the input). */
  const puzzleSolves = computed(() => solves.value.filter((s) => s.puzzleId === model.value))

  return { counts, puzzleSolves }
}
