<template>
    <li class="m3-list-item" :class="[`m3-list-item--${variant}`, { 'is-interactive': interactive, 'is-featured': featured }]">
        <component :is="to ? NuxtLink : 'div'" :to="to" class="m3-list-item__inner">
            <slot name="prepend">
                <ExpressiveUiShape v-if="icon" :shape="shape" :size="featured ? 72 : size"
                    :color="shapeColor ?? (variant === 'default' ? 'primary' : variant)"
                    :variant="featured ? 'filled' : 'tonal'" class="m3-list-item__shape">
                    <v-icon :icon="icon" :size="Math.round((featured ? 72 : size) * 0.48)" />
                </ExpressiveUiShape>
            </slot>
            <div class="m3-list-item__body">
                <div v-if="title" class="m3-list-item__title">{{ title }}</div>
                <div v-if="subtitle" class="m3-list-item__subtitle">{{ subtitle }}</div>
                <slot />
            </div>
            <slot name="append">
                <span v-if="to" class="m3-list-item__arrow" aria-hidden="true">
                    <v-icon icon="mdi-arrow-right" />
                </span>
            </slot>
        </component>
    </li>
</template>

<script lang="ts" setup>
import { NuxtLink } from '#components'
import type { ShapeName } from '~/lib/expressive-ui/shapes'

/** Item of an `ExpressiveUiList`. Renders as a link when `to` is set. */
const props = withDefaults(defineProps<{
    title?: string
    subtitle?: string
    icon?: string
    shape?: ShapeName
    /** Shape size, in px (featured items use a bigger one). */
    size?: number
    /** Overrides the shape color (defaults to the variant color). */
    shapeColor?: string
    /** Container color. */
    variant?: 'default' | 'primary' | 'secondary' | 'error'
    /** Bigger, filled shape and larger title. */
    featured?: boolean
    to?: string
    /** Morph corners on hover. Defaults to on. */
    hoverable?: boolean
}>(), {
    shape: 'cookie9',
    size: 48,
    variant: 'default',
    hoverable: true,
})

const interactive = computed(() => props.hoverable || !!props.to)
</script>

<style scoped>
.m3-list-item {
    --m3-item-inner-r: 8px;
    border-radius: var(--m3-item-inner-r);
    background: var(--m3-list-item-bg, var(--m3-surface-container));
    transition: border-radius 0.5s var(--m3-spring), background-color 0.2s, transform 0.5s var(--m3-spring);
}

.m3-list-item:first-child {
    border-top-left-radius: var(--m3-list-radius, 32px);
    border-top-right-radius: var(--m3-list-radius, 32px);
}

.m3-list-item:last-child {
    border-bottom-left-radius: var(--m3-list-radius, 32px);
    border-bottom-right-radius: var(--m3-list-radius, 32px);
}

.m3-list-item.is-interactive:hover {
    border-radius: var(--m3-list-radius, 32px);
    --shape-rotate: 45deg;
}

.m3-list-item--default.is-interactive:hover {
    background: var(--m3-list-item-bg-hover, var(--m3-surface-container-high));
}

.m3-list-item--primary {
    background: var(--m3-primary-container);
    color: var(--m3-on-primary-container);
}

.m3-list-item--secondary {
    background: var(--m3-secondary-container);
    color: var(--m3-on-secondary-container);
}

.m3-list-item--error {
    background: var(--m3-error-container);
}

.m3-list-item:has(> a.m3-list-item__inner:active) {
    transform: scale(0.98);
}

.m3-list-item__inner {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: var(--m3-list-item-padding, 14px 18px 14px 14px);
    color: inherit;
    text-decoration: none;
    border-radius: inherit;
}

.is-featured .m3-list-item__inner {
    gap: 20px;
    padding: 24px 24px 24px 20px;
}

a.m3-list-item__inner:focus-visible {
    outline: 3px solid rgb(var(--v-theme-primary));
    outline-offset: 2px;
}

.m3-list-item__body {
    flex-grow: 1;
    min-width: 0;
}

.m3-list-item__title {
    font-size: 1.0625rem;
    font-weight: 700;
    line-height: 1.3;
}

.m3-list-item--error .m3-list-item__title {
    color: rgb(var(--v-theme-error));
}

.is-featured .m3-list-item__title {
    font-size: 1.375rem;
    font-weight: 800;
    letter-spacing: -0.015em;
}

.m3-list-item__subtitle {
    margin-top: 2px;
    font-size: 0.875rem;
    line-height: 1.45;
    opacity: 0.75;
}

.is-featured .m3-list-item__subtitle {
    font-size: 0.95rem;
    opacity: 0.85;
}

.m3-list-item__arrow {
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: 48px;
    height: 48px;
    border-radius: 50%;
    background: rgb(var(--v-theme-primary));
    color: rgb(var(--v-theme-on-primary));
    transition: border-radius 0.45s var(--m3-spring), transform 0.45s var(--m3-spring);
}

.m3-list-item:hover .m3-list-item__arrow {
    border-radius: 16px;
    transform: translateX(4px);
}

@media (max-width: 599px) {
    .m3-list-item__inner {
        flex-wrap: wrap;
    }

    .m3-list-item__inner > :deep(.v-btn) {
        width: 100%;
    }

    .is-featured .m3-list-item__inner {
        flex-wrap: nowrap;
        padding: 20px;
        gap: 16px;
    }

    .is-featured .m3-list-item__shape {
        display: none;
    }
}
</style>
