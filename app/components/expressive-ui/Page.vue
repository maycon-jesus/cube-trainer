<template>
    <v-container class="m3-page py-6 py-md-10" :style="{ maxWidth: `${maxWidth}px` }">
        <slot />
    </v-container>
</template>

<script lang="ts" setup>
/**
 * Material 3 Expressive page shell.
 * Defines the `--m3-*` tokens and the shared utility classes (`.m3-btn`, `.m3-icon-btn`)
 * and transitions (`m3-swap`, `m3-pop`, `m3-list`) used by every Expressive UI component inside it.
 */
withDefaults(defineProps<{
    maxWidth?: number
}>(), {
    maxWidth: 920,
})
</script>

<style>
/* Tokens derived from the Vuetify theme so every app theme works */
.m3-page {
    --m3-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
    --m3-emphasized: cubic-bezier(0.2, 0, 0, 1);
    --m3-primary-container: color-mix(in srgb, rgb(var(--v-theme-primary)) 20%, rgb(var(--v-theme-surface)));
    --m3-on-primary-container: color-mix(in srgb, rgb(var(--v-theme-primary)) 45%, rgb(var(--v-theme-on-surface)));
    --m3-secondary-container: color-mix(in srgb, rgb(var(--v-theme-secondary)) 20%, rgb(var(--v-theme-surface)));
    --m3-on-secondary-container: color-mix(in srgb, rgb(var(--v-theme-secondary)) 45%, rgb(var(--v-theme-on-surface)));
    --m3-error-container: color-mix(in srgb, rgb(var(--v-theme-error)) 14%, rgb(var(--v-theme-surface)));
    --m3-on-error-container: color-mix(in srgb, rgb(var(--v-theme-error)) 55%, rgb(var(--v-theme-on-surface)));
    --m3-surface-container: color-mix(in srgb, rgb(var(--v-theme-on-surface)) 5%, rgb(var(--v-theme-surface)));
    --m3-surface-container-high: color-mix(in srgb, rgb(var(--v-theme-on-surface)) 9%, rgb(var(--v-theme-surface)));
}

/* Buttons whose shape morphs on press */
.m3-page .m3-btn {
    --m3-btn-r: 20px;
    --v-btn-height: 44px;
    border-radius: var(--m3-btn-r) !important;
    text-transform: none;
    letter-spacing: 0;
    font-weight: 700;
    padding-inline: 20px;
    transition: border-radius 0.45s var(--m3-spring), background-color 0.2s, box-shadow 0.2s;
}

.m3-page .m3-btn:active:not(.v-btn--disabled) {
    border-radius: 12px !important;
}

.m3-page .m3-btn--lg {
    --v-btn-height: 52px;
    --m3-btn-r: 26px;
    padding-inline: 24px;
    font-size: 1rem;
}

.m3-page .m3-btn--xl {
    --v-btn-height: 64px;
    --m3-btn-r: 32px;
    padding-inline: 32px;
    font-size: 1.0625rem;
}

.m3-page .m3-icon-btn {
    border-radius: 50%;
    transition: border-radius 0.45s var(--m3-spring);
}

.m3-page .m3-icon-btn:hover,
.m3-page .m3-icon-btn:active {
    border-radius: 14px;
}

/* Transitions */
.m3-swap-enter-active {
    transition: opacity 0.3s var(--m3-emphasized), transform 0.6s var(--m3-spring);
}

.m3-swap-leave-active {
    transition: opacity 0.15s, transform 0.2s var(--m3-emphasized);
}

.m3-swap-enter-from {
    opacity: 0;
    transform: translateY(24px) scale(0.97);
}

.m3-swap-leave-to {
    opacity: 0;
    transform: scale(0.98);
}

.m3-pop-enter-active {
    transition: opacity 0.25s, transform 0.5s var(--m3-spring);
}

.m3-pop-leave-active {
    transition: opacity 0.2s, transform 0.2s;
}

.m3-pop-enter-from,
.m3-pop-leave-to {
    opacity: 0;
    transform: scale(0.95);
}

.m3-list-enter-active,
.m3-list-leave-active {
    transition: opacity 0.3s, transform 0.5s var(--m3-spring);
}

.m3-list-enter-from,
.m3-list-leave-to {
    opacity: 0;
    transform: scale(0.9);
}

@media (prefers-reduced-motion: reduce) {

    .m3-page *,
    .m3-page *::before,
    .m3-page *::after {
        transition-duration: 0.01ms !important;
        animation-duration: 0.01ms !important;
        animation-iteration-count: 1 !important;
    }
}
</style>
