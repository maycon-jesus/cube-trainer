<template>
    <header class="m3-section-header" :class="`m3-section-header--${size}`">
        <ExpressiveUiShape v-if="icon" :shape="shape" :size="size === 'lg' ? 52 : 40" :color="color">
            <v-icon :icon="icon" :size="size === 'lg' ? 26 : 20" />
        </ExpressiveUiShape>
        <div class="flex-grow-1">
            <component :is="size === 'lg' ? 'h2' : 'h3'" class="m3-section-header__title">{{ title }}</component>
            <p v-if="subtitle" class="m3-section-header__subtitle">{{ subtitle }}</p>
        </div>
        <slot name="append" />
    </header>
</template>

<script lang="ts" setup>
import type { ShapeName } from '~/lib/expressive-ui/shapes'

/** Section title with an optional tonal shape icon and trailing slot. */
withDefaults(defineProps<{
    title: string
    subtitle?: string
    icon?: string
    shape?: ShapeName
    /** Vuetify theme color name. */
    color?: string
    size?: 'md' | 'lg'
}>(), {
    shape: 'cookie9',
    color: 'primary',
    size: 'lg',
})
</script>

<style scoped>
.m3-section-header {
    display: flex;
    align-items: center;
    gap: 16px;
    margin-bottom: 16px;
}

.m3-section-header--lg {
    padding-inline: 4px;
}

.m3-section-header--md {
    gap: 10px;
}

.m3-section-header:hover {
    --shape-rotate: 45deg;
}

.m3-section-header__title {
    font-weight: 800;
    line-height: 1.2;
}

.m3-section-header--lg .m3-section-header__title {
    font-size: 1.75rem;
    letter-spacing: -0.02em;
}

.m3-section-header--md .m3-section-header__title {
    font-size: 1.25rem;
    letter-spacing: -0.015em;
}

.m3-section-header__subtitle {
    font-size: 0.95rem;
    color: rgba(var(--v-theme-on-surface), 0.7);
}
</style>
