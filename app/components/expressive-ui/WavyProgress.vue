<template>
    <div class="m3-wavy" :class="{ 'is-complete': complete, 'is-moving': animated && !complete }" :style="rootStyle"
        role="progressbar" :aria-valuenow="clamped" aria-valuemin="0" aria-valuemax="100">
        <div class="m3-wavy__active" :style="{ width: `${clamped}%` }" />
        <div class="m3-wavy__track" />
    </div>
</template>

<script lang="ts" setup>
/**
 * Material 3 Expressive wavy linear progress indicator.
 * The filled part is a wave; once it reaches 100% it flattens into a straight bar.
 */
const props = withDefaults(defineProps<{
    /** 0–100. */
    value: number
    /** Vuetify theme color name. */
    color?: string
    /** Color used once the value reaches 100. */
    completeColor?: string
    /** Makes the wave flow. */
    animated?: boolean
}>(), {
    color: 'primary',
    completeColor: 'success',
    animated: false,
})

const clamped = computed(() => Math.max(0, Math.min(100, props.value)))
const complete = computed(() => clamped.value >= 100)

const rootStyle = computed(() => {
    const c = `rgb(var(--v-theme-${complete.value ? props.completeColor : props.color}))`
    return {
        '--wave-color': c,
        '--wave-track': `color-mix(in srgb, ${c} 22%, rgb(var(--v-theme-surface)))`,
    }
})
</script>

<style scoped>
.m3-wavy {
    --wave-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='28' height='14' viewBox='0 0 28 14'%3E%3Cpath d='M0 7 Q7 1.5 14 7 T28 7' fill='none' stroke='black' stroke-width='4'/%3E%3C/svg%3E");
    display: flex;
    align-items: center;
    height: 14px;
}

.m3-wavy__active {
    height: 14px;
    flex-shrink: 0;
    background: var(--wave-color);
    -webkit-mask: var(--wave-mask) repeat-x 0 50% / 28px 14px;
    mask: var(--wave-mask) repeat-x 0 50% / 28px 14px;
    transition: width 0.5s cubic-bezier(0.2, 0, 0, 1);
}

.m3-wavy.is-moving .m3-wavy__active {
    animation: m3-wave-flow 1s linear infinite;
}

.m3-wavy__track {
    flex: 1;
    height: 4px;
    margin-left: 4px;
    border-radius: 999px;
    background: var(--wave-track);
}

.m3-wavy.is-complete .m3-wavy__active {
    height: 4px;
    border-radius: 999px;
    -webkit-mask: none;
    mask: none;
}

.m3-wavy.is-complete .m3-wavy__track {
    display: none;
}

@keyframes m3-wave-flow {
    to {
        -webkit-mask-position: 28px 50%;
        mask-position: 28px 50%;
    }
}

@media (prefers-reduced-motion: reduce) {
    .m3-wavy__active {
        animation: none !important;
        transition: none;
    }
}
</style>
