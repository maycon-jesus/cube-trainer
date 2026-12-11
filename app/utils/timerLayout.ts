// User-configurable layout of the timer screens: which modules show, in which column and in what order.
// Pure data + normalization; persisted by the config store.

export const TIMER_MODULE_IDS = ['selector', 'scramble', 'timer', 'preview', 'stats', 'solves'] as const
export type TimerModuleId = typeof TIMER_MODULE_IDS[number]

/** `side` is the narrow column, `main` the wide one (only distinct from lg up). */
export type TimerModuleColumn = 'side' | 'main'

export type TimerModuleConfig = {
  id: TimerModuleId
  column: TimerModuleColumn
  hidden: boolean
}

export const TIMER_PREVIEW_SIZES = ['sm', 'md', 'lg'] as const
export type TimerPreviewSize = typeof TIMER_PREVIEW_SIZES[number]

export const TIMER_SOLVES_COUNTS = [5, 12, 25, 50, 100] as const

export type TimerLayout = {
  /** Side of the screen the narrow column sits on (lg up). */
  sidebar: 'left' | 'right'
  /** Flat order: the single-column (mobile) order; each column keeps its relative order on lg. */
  modules: TimerModuleConfig[]
  options: {
    solvesCount: number
    previewSize: TimerPreviewSize
  }
}

export const TIMER_MODULE_META: Record<TimerModuleId, { icon: string, hideable: boolean }> = {
  selector: { icon: 'i-mdi-cube-outline', hideable: true },
  scramble: { icon: 'i-mdi-shuffle-variant', hideable: true },
  timer: { icon: 'i-mdi-timer-outline', hideable: false },
  preview: { icon: 'i-mdi-eye-outline', hideable: true },
  stats: { icon: 'i-mdi-chart-box-outline', hideable: true },
  solves: { icon: 'i-mdi-format-list-numbered', hideable: true },
}

export function defaultTimerLayout(): TimerLayout {
  return {
    sidebar: 'left',
    modules: [
      { id: 'selector', column: 'side', hidden: false },
      { id: 'scramble', column: 'main', hidden: false },
      { id: 'timer', column: 'main', hidden: false },
      { id: 'preview', column: 'main', hidden: false },
      { id: 'stats', column: 'side', hidden: false },
      { id: 'solves', column: 'side', hidden: false },
    ],
    options: {
      solvesCount: 12,
      previewSize: 'md',
    },
  }
}

/** Repairs a stored layout: drops unknown/duplicate modules, appends missing ones, clamps options. */
export function normalizeTimerLayout(raw: unknown): TimerLayout {
  const fallback = defaultTimerLayout()
  if (!raw || typeof raw !== 'object') return fallback
  const value = raw as Partial<TimerLayout>

  const seen = new Set<TimerModuleId>()
  const modules: TimerModuleConfig[] = []
  for (const item of Array.isArray(value.modules) ? value.modules : []) {
    if (!item || !TIMER_MODULE_IDS.includes(item.id) || seen.has(item.id)) continue
    seen.add(item.id)
    modules.push({
      id: item.id,
      column: item.column === 'side' ? 'side' : 'main',
      hidden: TIMER_MODULE_META[item.id].hideable && item.hidden === true,
    })
  }
  for (const item of fallback.modules) {
    if (!seen.has(item.id)) modules.push(item)
  }

  const options = { ...fallback.options, ...(value.options ?? {}) }
  if (!TIMER_PREVIEW_SIZES.includes(options.previewSize)) options.previewSize = fallback.options.previewSize
  const count = Math.floor(Number(options.solvesCount))
  options.solvesCount = Number.isFinite(count) ? Math.min(1000, Math.max(1, count)) : fallback.options.solvesCount

  return {
    sidebar: value.sidebar === 'right' ? 'right' : 'left',
    modules,
    options,
  }
}
