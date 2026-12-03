<template>
    <UPageCard :title="t('title')" :description="t('subtitle')" icon="i-mdi-palette-outline" variant="subtle"
        :ui="{ leadingIcon: 'text-primary' }">
        <div class="flex flex-col gap-6">
            <UFormField :label="t('theme')">
                <div ref="gridEl" class="grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-3">
                    <button v-for="option in visibleThemes" :key="option.value" type="button"
                        class="w-full cursor-pointer rounded-xl p-2 text-left ring transition hover:bg-elevated focus-visible:outline-2 focus-visible:outline-primary active:scale-95"
                        :class="currentTheme === option.value ? 'bg-primary/10 ring-primary' : 'bg-default ring-default'"
                        :aria-pressed="currentTheme === option.value" @click="currentTheme = option.value">
                        <SettingsThemePreview :colors="option.colors" />

                        <div class="mt-2 flex items-center gap-2 px-1">
                            <UIcon :name="option.icon" class="size-4.5 shrink-0" />
                            <span class="flex-1 truncate text-sm font-bold">{{ t(option.label) }}</span>
                            <UIcon v-if="currentTheme === option.value" name="i-mdi-check-circle"
                                class="size-5 shrink-0 text-primary" />
                        </div>
                    </button>
                </div>

                <div v-if="canExpand" class="mt-4 flex justify-center">
                    <UButton :label="expanded ? t('showLess') : t('showMore', { count: hiddenCount })"
                        :trailing-icon="expanded ? 'i-mdi-chevron-up' : 'i-mdi-chevron-down'" variant="soft"
                        @click="expanded = !expanded" />
                </div>
            </UFormField>

            <UFormField :label="t('language')">
                <ULocaleSelect v-model="currentLocale" :locales="availableLocales" class="w-full" />
            </UFormField>
        </div>
    </UPageCard>
</template>

<script setup lang="ts">
import { useConfigStore } from '~/stores/db/config'
import { themeOptions as themeOptionDefs, themes } from '~~/config/themes'
import * as uiLocales from '@nuxt/ui/locale'

const { t, locale, locales, setLocale } = useI18n()

const appTheme = useAppTheme()
const config = useConfigStore()

const themeOptions = themeOptionDefs.map((option) => ({
    ...option,
    colors: themes[option.value].colors,
}))

// Minimum tile width and gap; keep in sync with the grid classes in the template.
const TILE_MIN_WIDTH = 140
const GRID_GAP = 12
const VISIBLE_ROWS = 2

const gridEl = ref<HTMLElement | null>(null)
const columns = ref(1)
const expanded = ref(false)

function measureColumns() {
    const el = gridEl.value
    if (!el) return
    const cols = Math.floor((el.clientWidth + GRID_GAP) / (TILE_MIN_WIDTH + GRID_GAP))
    columns.value = Math.max(1, cols)
}

let resizeObserver: ResizeObserver | undefined
onMounted(() => {
    measureColumns()
    resizeObserver = new ResizeObserver(measureColumns)
    if (gridEl.value) resizeObserver.observe(gridEl.value)
})
onBeforeUnmount(() => resizeObserver?.disconnect())

const collapsedCount = computed(() => columns.value * VISIBLE_ROWS)
const canExpand = computed(() => themeOptions.length > collapsedCount.value)
const hiddenCount = computed(() => themeOptions.length - collapsedCount.value)
const visibleThemes = computed(() =>
    expanded.value ? themeOptions : themeOptions.slice(0, collapsedCount.value),
)

type I18nLocale = { code: string; language?: string }

// Nuxt UI locales are keyed by their BCP 47 code (e.g. 'pt-BR'), while i18n uses
// short codes ('pt'). Match them through the i18n `language` field.
const uiLocaleList = Object.values(uiLocales)
const i18nLocales = computed(() => locales.value as I18nLocale[])

// Prefer the exact `language` match (pt-BR) over the short code (pt = Portugal).
function toUiLocale(l?: I18nLocale) {
    if (!l) return undefined
    return uiLocaleList.find((ui) => ui.code === l.language)
        ?? uiLocaleList.find((ui) => ui.code === l.code)
}

const availableLocales = computed(() =>
    i18nLocales.value.map(toUiLocale).filter((ui) => ui !== undefined),
)

const currentLocale = computed({
    get: () => toUiLocale(i18nLocales.value.find((l) => l.code === locale.value))?.code ?? locale.value,
    set: (uiCode: string) => {
        const target = i18nLocales.value.find((l) => toUiLocale(l)?.code === uiCode)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if (target) setLocale(target.code as any)
    },
})

const currentTheme = computed({
    get: () => config.theme,
    set: (name: string) => {
        appTheme.apply(name)
        config.theme = name
    },
})
</script>

<i18n src="./AppearanceSection.i18n.json"></i18n>
