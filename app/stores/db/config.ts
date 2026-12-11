import { useSessionsStore } from "./sessions"
import { defaultThemeName } from "~~/config/themes"
import { puzzlesDefinition } from "~~/lib/puzzle/puzzlesDefinition"
import { IndexedDatabase } from "~~/lib/db/indexedDatabase"
import { defaultCustomStats, normalizeCustomStat, type CustomStat } from "~/utils/customStats"
import { defaultTimerLayout, normalizeTimerLayout, type TimerLayout } from "~/utils/timerLayout"
import { defaultTimerSettings, normalizeTimerSettings, type TimerSettings } from "~/utils/timerSettings"

export type Config = {
    id: string,
    value: any
}

const db = new IndexedDatabase<Config>('config', {})

enum ConfigKeys {
    SessionId = 'sessionId',
    Puzzle = 'puzzle',
    Theme = 'theme',
    TimerStats = 'timerStats',
    TimerLayout = 'timerLayout',
    TimerSettings = 'timerSettings'
}

const configEntry = <T>(id: ConfigKeys, defValue: T) => {
    const entry = ref(defValue)
    return computed({
        get: () => entry.value,
        set: async (value: T) => {
            if (entry.value !== defValue) {
                await db.put({
                    id: id,
                    value: value
                })
            }
            entry.value = value
        }
    })
}

export const useConfigStore = defineStore('config', () => {
    const sessionId = configEntry(ConfigKeys.SessionId, '')
    const puzzle = configEntry(ConfigKeys.Puzzle, '')
    const theme = configEntry(ConfigKeys.Theme, '')
    const timerStats = ref<CustomStat[]>(defaultCustomStats())
    const timerLayout = ref<TimerLayout>(defaultTimerLayout())
    const timerSettings = ref<TimerSettings>(defaultTimerSettings())

    async function setTimerStats(stats: CustomStat[]) {
        const plain: CustomStat[] = JSON.parse(JSON.stringify(stats))
        timerStats.value = plain
        await db.put({ id: ConfigKeys.TimerStats, value: plain })
    }

    async function resetTimerStats() {
        timerStats.value = defaultCustomStats()
        await db.delete(ConfigKeys.TimerStats)
    }

    async function setTimerLayout(layout: TimerLayout) {
        const plain = normalizeTimerLayout(JSON.parse(JSON.stringify(layout)))
        timerLayout.value = plain
        await db.put({ id: ConfigKeys.TimerLayout, value: plain })
    }

    async function resetTimerLayout() {
        timerLayout.value = defaultTimerLayout()
        await db.delete(ConfigKeys.TimerLayout)
    }

    async function setTimerSettings(settings: TimerSettings) {
        const plain = normalizeTimerSettings(JSON.parse(JSON.stringify(settings)))
        timerSettings.value = plain
        await db.put({ id: ConfigKeys.TimerSettings, value: plain })
    }

    async function resetTimerSettings() {
        timerSettings.value = defaultTimerSettings()
        await db.delete(ConfigKeys.TimerSettings)
    }

    async function load() {
        sessionId.value = await loadSelectedSessionId()
        puzzle.value = await loadSelectedCubeType()
        theme.value = await loadSelectedTheme()
        timerStats.value = await loadTimerStats()
        timerLayout.value = normalizeTimerLayout((await db.get(ConfigKeys.TimerLayout))?.value)
        timerSettings.value = normalizeTimerSettings((await db.get(ConfigKeys.TimerSettings))?.value)
    }

    async function reset() {
        sessionId.value = ''
        puzzle.value = ''
        theme.value = ''
        timerStats.value = defaultCustomStats()
        timerLayout.value = defaultTimerLayout()
        timerSettings.value = defaultTimerSettings()
        await db.deleteDB()
    }

    return {
        load, sessionId, puzzle, theme, reset, timerStats, setTimerStats, resetTimerStats,
        timerLayout, setTimerLayout, resetTimerLayout,
        timerSettings, setTimerSettings, resetTimerSettings,
    }
})

async function loadSelectedSessionId(): Promise<string> {
    const sessionId = await db.get(ConfigKeys.SessionId)
    if (!sessionId) {
        const lastSession = await useSessionsStore().getLastSession()
        if (lastSession) {
            await db.add({
                id: ConfigKeys.SessionId,
                value: lastSession.id?.toString()
            })
        }
        return loadSelectedSessionId()
    } else {
        const exists = await useSessionsStore().getSession(sessionId.value)
        if (!exists) {
            await db.delete(ConfigKeys.SessionId)
            return loadSelectedSessionId()
        } else {
            return sessionId.value
        }
    }
}

async function loadSelectedCubeType() {
    const selectedCubeType = await db.get(ConfigKeys.Puzzle)
    if (!selectedCubeType) {
        const cubeType = Object.keys(puzzlesDefinition)[1]
        if (!cubeType) {
            throw new Error("Not exists cube definition")
        }
        await db.add({
            id: ConfigKeys.Puzzle,
            value: cubeType
        })
        return loadSelectedCubeType()
    } else {
        const cubeDefinition = puzzlesDefinition[selectedCubeType.value]
        if (!cubeDefinition) {
            await db.delete(ConfigKeys.Puzzle)
            return loadSelectedCubeType()
        } else {
            return cubeDefinition.id
        }
    }
}

async function loadSelectedTheme(): Promise<string> {
    const selectedTheme = await db.get(ConfigKeys.Theme)
    if (!selectedTheme) {
        await db.add({
            id: ConfigKeys.Theme,
            value: defaultThemeName
        })
        return loadSelectedTheme()
    } else {
        return selectedTheme.value
    }
}
async function loadTimerStats(): Promise<CustomStat[]> {
    const stored = await db.get(ConfigKeys.TimerStats)
    if (!Array.isArray(stored?.value)) return defaultCustomStats()
    return stored.value.map(normalizeCustomStat).filter((stat): stat is CustomStat => stat !== null)
}

export { db as configDb }
