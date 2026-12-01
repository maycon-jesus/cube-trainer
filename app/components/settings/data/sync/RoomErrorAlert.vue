<template>
    <div ref="root" class="error-card" role="alert">
        <ExpressiveUiShape shape="cookie4" :size="48" color="error" variant="filled">
            <v-icon icon="mdi-alert-outline" size="24" />
        </ExpressiveUiShape>
        <div class="flex-grow-1 overflow-hidden">
            <div class="error-title">{{ t('title') }}</div>
            <div class="text-body-2">{{ message }}</div>
            <div v-if="error.message" class="error-details text-caption mt-1">
                {{ t('details') }}: {{ error.message }}
            </div>
        </div>
        <v-btn icon="mdi-close" variant="text" size="small" class="m3-icon-btn" :aria-label="t('close')"
            @click="emit('close')" />
    </div>
</template>

<script lang="ts" setup>
import type { P2PError } from '~/lib/p2p/p2p'

const props = defineProps<{
    error: P2PError
}>()

const emit = defineEmits<{
    close: []
}>()

const { t, te } = useI18n()

const message = computed(() => {
    const key = `codes.${props.error.code}`
    return te(key) ? t(key) : t('codes.unknown')
})

// Bring the alert into view when it appears and whenever the error changes
const root = useTemplateRef<HTMLElement>('root')

function scrollToAlert() {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    root.value?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' })
}

onMounted(scrollToAlert)
watch(() => props.error, () => nextTick(scrollToAlert))
</script>

<style scoped>
.error-card {
    display: flex;
    align-items: flex-start;
    gap: 16px;
    padding: 20px;
    border-radius: 28px;
    background: color-mix(in srgb, rgb(var(--v-theme-error)) 14%, rgb(var(--v-theme-surface)));
    color: color-mix(in srgb, rgb(var(--v-theme-error)) 55%, rgb(var(--v-theme-on-surface)));
}

.error-title {
    font-size: 1.125rem;
    font-weight: 700;
    letter-spacing: -0.01em;
    margin-bottom: 2px;
}

.error-details {
    opacity: 0.8;
    word-break: break-word;
}
</style>

<i18n src="./RoomErrorAlert.i18n.json"></i18n>
