<template>
    <header class="m3-hero">
        <v-btn v-if="back" icon="mdi-arrow-left" variant="tonal" class="m3-icon-btn mb-6" :to="back"
            :aria-label="backLabel" />
        <div class="m3-hero__row">
            <ExpressiveUiShape :shape="shape" :size="size" :color="color" variant="filled" :spin="spin" :morph="morph"
                class="m3-hero__shape">
                <slot name="icon">
                    <v-icon :icon="icon" :size="Math.round(size * 0.45)" />
                </slot>
            </ExpressiveUiShape>
            <div class="flex-grow-1">
                <h1 class="m3-hero__title">{{ title }}</h1>
                <p v-if="subtitle" class="m3-hero__subtitle">{{ subtitle }}</p>
            </div>
        </div>
    </header>
</template>

<script lang="ts" setup>
import type { ShapeName } from '~/lib/expressive-ui/shapes'

/** Page title with a big Expressive shape and an optional back button. */
withDefaults(defineProps<{
    title: string
    subtitle?: string
    icon?: string
    shape?: ShapeName
    size?: number
    /** Vuetify theme color name. */
    color?: string
    spin?: boolean
    morph?: boolean
    /** Route for the back button; no button when omitted. */
    back?: string
    backLabel?: string
}>(), {
    shape: 'cookie9',
    size: 96,
    color: 'primary',
})
</script>

<style scoped>
.m3-hero {
    margin-bottom: 40px;
}

.m3-hero__row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 20px;
}

.m3-hero:hover {
    --shape-rotate: 40deg;
}

.m3-hero__title {
    font-size: clamp(2.25rem, 6vw, 3.5rem);
    line-height: 1.05;
    font-weight: 900;
    letter-spacing: -0.035em;
}

.m3-hero__subtitle {
    margin-top: 8px;
    font-size: 1.0625rem;
    line-height: 1.5;
    color: rgba(var(--v-theme-on-surface), 0.72);
    max-width: 52ch;
}
</style>
