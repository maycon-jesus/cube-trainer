<template>
    <section>
        <ExpressiveUiSectionHeader :title="t('title')" :subtitle="t('subtitle')" icon="mdi-palette-outline"
            shape="flower" />

        <ExpressiveUiList :radius="40" class="appearance-group">
            <ExpressiveUiListItem :hoverable="false">
                <div class="block-label">{{ t('theme') }}</div>

                <div ref="gridEl" class="theme-grid">
                    <button
                        v-for="option in visibleThemes"
                        :key="option.value"
                        type="button"
                        class="theme-tile"
                        :class="{ 'theme-tile--active': currentTheme === option.value }"
                        :aria-pressed="currentTheme === option.value"
                        @click="currentTheme = option.value"
                    >
                        <SettingsThemePreview :colors="option.colors" />

                        <div class="d-flex align-center ga-2 mt-2 px-1">
                            <v-icon :icon="option.icon" size="18" />
                            <span class="text-body-2 font-weight-bold text-truncate">{{ t(option.label) }}</span>
                            <v-spacer />
                            <Transition name="check-pop">
                                <v-icon
                                    v-if="currentTheme === option.value"
                                    icon="mdi-check-circle"
                                    color="primary"
                                    size="20"
                                />
                            </Transition>
                        </div>
                    </button>
                </div>

                <div v-if="canExpand" class="d-flex justify-center mt-4">
                    <v-btn
                        class="m3-btn"
                        variant="tonal"
                        color="primary"
                        :append-icon="expanded ? 'mdi-chevron-up' : 'mdi-chevron-down'"
                        @click="expanded = !expanded"
                    >
                        {{ expanded ? t('showLess') : t('showMore', { count: hiddenCount }) }}
                    </v-btn>
                </div>
            </ExpressiveUiListItem>

            <ExpressiveUiListItem :hoverable="false">
                <div class="block-label">{{ t('language') }}</div>
                <v-select
                    v-model="currentLocale"
                    :items="availableLocales"
                    item-title="name"
                    item-value="code"
                    prepend-inner-icon="mdi-translate"
                    variant="solo"
                    flat
                    rounded="pill"
                    bg-color="surface"
                    density="comfortable"
                    hide-details
                />
            </ExpressiveUiListItem>
        </ExpressiveUiList>
    </section>
</template>

<script setup lang="ts">
import { useConfigStore } from '~/stores/db/config'
import { themeOptions as themeOptionDefs, themes } from '~~/config/themes'

const { t, locale, locales, setLocale } = useI18n()

const theme = useTheme()
const config = useConfigStore()

const themeOptions = themeOptionDefs.map((option) => ({
    ...option,
    colors: themes[option.value].colors as Record<string, string>,
}))

// Minimum tile width and gap; keep in sync with the `.theme-grid` styles below.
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

const availableLocales = computed(() =>
    (locales.value as { code: string; name?: string }[]).map((l) => ({
        code: l.code,
        name: l.name ?? l.code,
    })),
)

const currentLocale = computed({
    get: () => locale.value,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    set: (code: string) => setLocale(code as any),
})

const currentTheme = computed({
    get: () => config.theme,
    set: (name: string) => {
        theme.change(name, {
            origin: '50% 50%',
        })
        config.theme = name
    },
})
</script>

<style scoped>
.appearance-group {
    --m3-list-item-padding: 24px;
}

.block-label {
    margin-bottom: 12px;
    font-size: 0.75rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: rgba(var(--v-theme-on-surface), 0.7);
}

/* Keep the min width in sync with TILE_MIN_WIDTH / GRID_GAP in the script */
.theme-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
    gap: 12px;
}

.theme-tile {
    display: block;
    width: 100%;
    padding: 8px;
    text-align: left;
    border: none;
    border-radius: 20px;
    background: rgb(var(--v-theme-surface));
    cursor: pointer;
    transition:
        border-radius 0.5s var(--m3-spring),
        transform 0.5s var(--m3-spring),
        background-color 0.25s;
}

.theme-tile:hover {
    border-radius: 28px;
    background: var(--m3-surface-container-high);
}

.theme-tile:active {
    transform: scale(0.96);
}

.theme-tile:focus-visible {
    outline: 3px solid rgba(var(--v-theme-primary), 0.5);
    outline-offset: 2px;
}

.theme-tile--active,
.theme-tile--active:hover {
    border-radius: 32px;
    background: var(--m3-primary-container);
    color: var(--m3-on-primary-container);
}

.theme-tile :deep(.theme-preview) {
    border-radius: 14px !important;
    transition: border-radius 0.5s var(--m3-spring);
}

.theme-tile--active :deep(.theme-preview),
.theme-tile:hover :deep(.theme-preview) {
    border-radius: 24px !important;
}

.check-pop-enter-active {
    transition: transform 0.45s var(--m3-spring), opacity 0.2s;
}

.check-pop-leave-active {
    transition: transform 0.15s, opacity 0.15s;
}

.check-pop-enter-from,
.check-pop-leave-to {
    opacity: 0;
    transform: scale(0.4);
}

@media (max-width: 599px) {
    .appearance-group {
        --m3-list-item-padding: 20px 16px;
    }
}
</style>

<i18n src="./AppearanceSection.i18n.json"></i18n>
