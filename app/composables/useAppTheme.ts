import { defaultThemeName, isThemeName, THEME_STORAGE_KEY, themedComponents, themes, type ThemeName } from '~~/config/themes'

export function useAppTheme() {
    const name = useState<ThemeName>('app-theme', () => defaultThemeName)
    const colorMode = useColorMode()

    function apply(value: unknown) {
        if (!isThemeName(value)) return
        name.value = value
        colorMode.preference = themes[value].dark ? 'dark' : 'light'

        if (import.meta.client) {
            document.documentElement.setAttribute('data-theme', value)
            try {
                localStorage.setItem(THEME_STORAGE_KEY, value)
            } catch {
                // Storage unavailable (private mode).
            }
        }
    }

    return { name: readonly(name), apply }
}

/** Syncs `appConfig.ui.*.defaultVariants` with the active theme. Call once at the app root. */
export function useThemeComponentDefaults() {
    const { name } = useAppTheme()
    const ui = useAppConfig().ui as Record<string, Record<string, unknown> | undefined>

    watch(name, (value) => {
        const overrides = themes[value].components
        for (const component of themedComponents) {
            const defaults = overrides[component]?.defaultVariants
            if (defaults) {
                ui[component] = { ...ui[component], defaultVariants: { ...defaults } }
            } else if (ui[component]?.defaultVariants) {
                // Restore Nuxt UI defaults.
                const { defaultVariants: _, ...rest } = ui[component]!
                ui[component] = rest
            }
        }
    }, { immediate: true })
}
