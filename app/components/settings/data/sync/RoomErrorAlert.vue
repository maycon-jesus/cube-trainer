<template>
    <div ref="root" role="alert">
        <UAlert :title="t('title')" color="error" variant="subtle" icon="i-mdi-alert-outline"
            :close="{ 'aria-label': t('close') }" @update:open="emit('close')">
            <template #description>
                <p>{{ message }}</p>
                <p v-if="error.message" class="mt-1 text-xs break-words opacity-80">
                    {{ t('details') }}: {{ error.message }}
                </p>
            </template>
        </UAlert>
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

<i18n src="./RoomErrorAlert.i18n.json"></i18n>
