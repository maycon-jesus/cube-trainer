<template>
    <div class="m3-shape" :class="{ 'm3-shape--spin': spin }" :style="rootStyle" aria-hidden="true">
        <div class="m3-shape__bg" :style="{ clipPath: polygon(current) }" />
        <div class="m3-shape__content">
            <slot />
        </div>
    </div>
</template>

<script lang="ts" setup>
/**
 * Material 3 Expressive shape: a container clipped to a polygon (cookie, flower…).
 * Every shape uses the same number of points, so `clip-path` can interpolate
 * between them and `morph` gets a real shape-morphing animation.
 */
type ShapeName = 'circle' | 'cookie4' | 'cookie6' | 'cookie9' | 'cookie12' | 'flower'

const props = withDefaults(defineProps<{
    shape?: ShapeName
    size?: number
    /** Vuetify theme color name. */
    color?: string
    variant?: 'filled' | 'tonal'
    /** Rotates the shape continuously. */
    spin?: boolean
    /** Cycles through shapes, morphing between them. */
    morph?: boolean
}>(), {
    shape: 'cookie9',
    size: 56,
    color: 'primary',
    variant: 'tonal',
    spin: false,
    morph: false,
})

const POINTS = 96
const SPECS: Record<ShapeName, { lobes: number, depth: number }> = {
    circle: { lobes: 0, depth: 0 },
    cookie4: { lobes: 4, depth: 0.12 },
    cookie6: { lobes: 6, depth: 0.1 },
    cookie9: { lobes: 9, depth: 0.08 },
    cookie12: { lobes: 12, depth: 0.06 },
    flower: { lobes: 8, depth: 0.2 },
}
const MORPH_CYCLE: ShapeName[] = ['cookie9', 'flower', 'cookie4', 'circle', 'cookie6', 'cookie12']

function polygon(name: ShapeName) {
    const { lobes, depth } = SPECS[name]
    const pts: string[] = []
    for (let i = 0; i < POINTS; i++) {
        const a = (i / POINTS) * Math.PI * 2
        const r = 50 * (1 - depth * (1 - Math.cos(lobes * a)) / 2)
        pts.push(`${(50 + r * Math.cos(a)).toFixed(2)}% ${(50 + r * Math.sin(a)).toFixed(2)}%`)
    }
    return `polygon(${pts.join(',')})`
}

const morphIndex = ref(0)
const current = computed<ShapeName>(() => props.morph ? MORPH_CYCLE[morphIndex.value]! : props.shape)

let timer: ReturnType<typeof setInterval> | undefined
watch(() => props.morph, (on) => {
    clearInterval(timer)
    timer = on ? setInterval(() => { morphIndex.value = (morphIndex.value + 1) % MORPH_CYCLE.length }, 650) : undefined
}, { immediate: true })
onBeforeUnmount(() => clearInterval(timer))

const rootStyle = computed(() => {
    const c = `rgb(var(--v-theme-${props.color}))`
    return {
        width: `${props.size}px`,
        height: `${props.size}px`,
        '--shape-bg': props.variant === 'filled' ? c : `color-mix(in srgb, ${c} 22%, rgb(var(--v-theme-surface)))`,
        '--shape-fg': props.variant === 'filled' ? `rgb(var(--v-theme-on-${props.color}))` : c,
    }
})
</script>

<style scoped>
.m3-shape {
    position: relative;
    display: inline-grid;
    place-items: center;
    flex-shrink: 0;
    color: var(--shape-fg);
}

.m3-shape__bg {
    position: absolute;
    inset: 0;
    background: var(--shape-bg);
    transform: rotate(var(--shape-rotate, 0deg));
    transition:
        clip-path 0.6s cubic-bezier(0.34, 1.56, 0.64, 1),
        transform 0.7s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.m3-shape--spin .m3-shape__bg {
    animation: m3-shape-spin 6s linear infinite;
}

.m3-shape__content {
    position: relative;
    display: grid;
    place-items: center;
}

@keyframes m3-shape-spin {
    to {
        transform: rotate(360deg);
    }
}

@media (prefers-reduced-motion: reduce) {
    .m3-shape__bg {
        transition: none;
        animation: none !important;
    }
}
</style>
