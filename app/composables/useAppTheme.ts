import { defaultThemeName, isThemeName, themes, type ThemeName } from '~~/config/themes'

/** Active app theme: drives `html[data-theme]` and the Nuxt UI color mode. */
export function useAppTheme() {
    const name = useState<ThemeName>('app-theme', () => defaultThemeName)
    const colorMode = useColorMode()

    function apply(value: string) {
        if (!isThemeName(value)) return
        name.value = value
        colorMode.preference = themes[value].dark ? 'dark' : 'light'
    }

    return { name, apply }
}
