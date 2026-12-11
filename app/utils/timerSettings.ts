// User-configurable timer behaviour (inspection, hold time, fullscreen...).
// Pure data + normalization; persisted by the config store.

import { TRAINING_SELECTION_MODES, type TrainingSelectionMode } from '~/utils/trainingSelection'

export const TIMER_TIME_DISPLAYS = ['live', 'seconds', 'hidden'] as const
/** What the display shows while the timer runs. */
export type TimerTimeDisplay = typeof TIMER_TIME_DISPLAYS[number]

export const INSPECTION_MIN_SECONDS = 1
export const INSPECTION_MAX_SECONDS = 60
export const HOLD_MIN_MS = 0
export const HOLD_MAX_MS = 2000

/** WCA: going over the inspection limit is +2, going over it by 2s more is DNF. */
export const INSPECTION_DNF_GRACE_MS = 2000

export type TimerSettings = {
  /** Timer covers the whole screen while inspecting/running. */
  fullscreen: boolean
  /** ms the spacebar/touch must be held before the timer is ready. */
  holdMs: number
  timeDisplay: TimerTimeDisplay
  /** Any key (not only space) stops a running timer. */
  stopWithAnyKey: boolean
  /** Training timer: shows the current case (name, image, solutions) on screen. */
  showTrainingCase: boolean
  /** Training timer: shows the case's solution algorithm in fullscreen (needs showTrainingCase). */
  showTrainingSolution: boolean
  /** Training timer: how the next case is picked from the training set. */
  trainingSelection: TrainingSelectionMode
  inspection: {
    enabled: boolean
    seconds: number
    /** Applies +2 / DNF automatically when inspection runs over. */
    autoPenalty: boolean
    /** Beeps when 8s and 3s of inspection are left (WCA 8s/12s calls). */
    alerts: boolean
  }
}

export function defaultTimerSettings(): TimerSettings {
  return {
    fullscreen: true,
    holdMs: 300,
    timeDisplay: 'live',
    stopWithAnyKey: false,
    showTrainingCase: true,
    showTrainingSolution: true,
    trainingSelection: 'random',
    inspection: {
      enabled: false,
      seconds: 15,
      autoPenalty: true,
      alerts: true,
    },
  }
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = Math.round(Number(value))
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

/** Repairs stored settings: fills missing fields and clamps numbers. */
export function normalizeTimerSettings(raw: unknown): TimerSettings {
  const fallback = defaultTimerSettings()
  if (!raw || typeof raw !== 'object') return fallback
  const value = raw as Partial<TimerSettings>
  const inspection = (value.inspection ?? {}) as Partial<TimerSettings['inspection']>

  return {
    fullscreen: bool(value.fullscreen, fallback.fullscreen),
    holdMs: clampInt(value.holdMs, HOLD_MIN_MS, HOLD_MAX_MS, fallback.holdMs),
    timeDisplay: TIMER_TIME_DISPLAYS.includes(value.timeDisplay as TimerTimeDisplay)
      ? value.timeDisplay as TimerTimeDisplay
      : fallback.timeDisplay,
    stopWithAnyKey: bool(value.stopWithAnyKey, fallback.stopWithAnyKey),
    showTrainingCase: bool(value.showTrainingCase, fallback.showTrainingCase),
    showTrainingSolution: bool(value.showTrainingSolution, fallback.showTrainingSolution),
    trainingSelection: TRAINING_SELECTION_MODES.includes(value.trainingSelection as TrainingSelectionMode)
      ? value.trainingSelection as TrainingSelectionMode
      : fallback.trainingSelection,
    inspection: {
      enabled: bool(inspection.enabled, fallback.inspection.enabled),
      seconds: clampInt(inspection.seconds, INSPECTION_MIN_SECONDS, INSPECTION_MAX_SECONDS, fallback.inspection.seconds),
      autoPenalty: bool(inspection.autoPenalty, fallback.inspection.autoPenalty),
      alerts: bool(inspection.alerts, fallback.inspection.alerts),
    },
  }
}
