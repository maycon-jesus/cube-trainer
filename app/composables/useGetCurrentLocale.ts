export function useGetCurrentLocale(): string {
    const { locales, locale } = useNuxtApp().$i18n
    return locales.value.find(l => l.code === locale.value)?.language ?? locale.value
}