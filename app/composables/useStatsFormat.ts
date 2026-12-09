/** Locale-aware formatters shared by the statistics dashboard cards. */
export function useStatsFormat() {
  // Global scope: composables have no <i18n> block of their own.
  const { t, n, locale } = useI18n({ useScope: 'global' })

  const shortDate = computed(() => new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short' }))
  const longDate = computed(() => new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short', year: 'numeric' }))
  const weekdayName = computed(() => new Intl.DateTimeFormat(locale.value, { weekday: 'long' }))
  const weekdayShort = computed(() => new Intl.DateTimeFormat(locale.value, { weekday: 'short' }))

  /** `1h 23min`, `4min 10s`, `12s`. */
  function formatDuration(ms: number | null | undefined): string {
    if (ms === null || ms === undefined) return '—'
    const { hours, minutes, seconds } = splitDuration(ms)
    const h = t('common.units.hour')
    const min = t('common.units.minute')
    const s = t('common.units.second')
    if (hours > 0) return `${hours}${h} ${minutes}${min}`
    if (minutes > 0) return `${minutes}${min} ${seconds}${s}`
    return `${seconds}${s}`
  }

  /** 0.123 -> `12.3%` (or `12%` with `digits = 0`). */
  function formatPercent(share: number | null | undefined, digits = 1): string {
    if (share === null || share === undefined || !isFinite(share)) return '—'
    return n(share, { style: 'percent', maximumFractionDigits: digits })
  }

  /** Signed seconds difference, e.g. `-0.42s` / `+1.10s`. */
  function formatDeltaMs(ms: number): string {
    const sign = ms > 0 ? '+' : ms < 0 ? '−' : ''
    return `${sign}${formatMs(Math.abs(ms))}`
  }

  /** Jan 1 = a fixed Sunday, so `weekday(0)` is Sunday in every locale. */
  function weekday(day: number, style: 'long' | 'short' = 'long'): string {
    const date = Date.UTC(2023, 0, 1 + day, 12)
    return (style === 'long' ? weekdayName : weekdayShort).value.format(date)
  }

  return {
    formatDuration,
    formatPercent,
    formatDeltaMs,
    weekday,
    formatShortDate: (ts: number) => shortDate.value.format(ts),
    formatLongDate: (ts: number) => longDate.value.format(ts),
  }
}
