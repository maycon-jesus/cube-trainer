import { THEME_STORAGE_KEY } from '~~/config/themes'

/** Runs after hydration: earlier would mismatch the prerendered HTML. */
export default defineNuxtPlugin((nuxtApp) => {
    nuxtApp.hooks.hookOnce('app:suspense:resolve', () => {
        let stored: string | null = null
        try {
            stored = localStorage.getItem(THEME_STORAGE_KEY)
        } catch {
            return
        }
        nuxtApp.runWithContext(() => useAppTheme().apply(stored))
    })
})
