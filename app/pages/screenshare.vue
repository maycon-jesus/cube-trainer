<template>
    <div class="flex h-dvh flex-col">
        <!-- Lobby -->
        <main v-if="!code" class="m-auto flex w-full max-w-md flex-col gap-6 p-4">
            <div class="text-center">
                <UIcon name="i-mdi-monitor-share" class="size-14 text-primary" />
                <h1 class="mt-2 text-2xl font-extrabold text-highlighted">{{ t('title') }}</h1>
                <p class="mt-1 text-muted">{{ t('subtitle') }}</p>
            </div>

            <SettingsDataSyncRoomErrorAlert v-if="error" :error="error" @close="room.error.value = undefined" />

            <UButton :label="t('lobby.create')" icon="i-mdi-plus" size="xl" block :disabled="entering"
                @click="enter(() => room.create())" />
            <USeparator :label="t('lobby.or')" />
            <form class="flex gap-2" @submit.prevent="enter(() => room.join(joinCode))">
                <UInput v-model="joinCode" :placeholder="t('lobby.code')" :aria-label="t('lobby.code')"
                    icon="i-mdi-key-outline" autocomplete="off" size="xl" class="flex-1" />
                <UButton type="submit" :label="t('lobby.join')" color="neutral" variant="subtle" size="xl"
                    :disabled="entering || !joinCode.trim()" />
            </form>
        </main>

        <!-- Room -->
        <template v-else>
            <header class="flex flex-wrap items-center gap-2 border-b border-default p-3">
                <h1 class="sr-only">{{ t('title') }}</h1>
                <code class="font-mono font-bold tracking-wider">{{ code }}</code>
                <UButton :label="t('room.copyLink')" :icon="copied ? 'i-mdi-check' : 'i-mdi-link-variant'"
                    color="neutral" variant="soft" @click="copy(roomUrl)" />
                <UBadge :label="t('room.participants', peerIds.length + 1)" icon="i-mdi-account-multiple"
                    color="neutral" variant="subtle" size="lg" role="status" />

                <div class="ms-auto flex flex-wrap items-center gap-2">
                    <UButton v-if="isPresenting" :label="t('room.stop')" icon="i-mdi-monitor-off" color="error"
                        @click="room.stop()" />
                    <UTooltip v-else :text="t('room.unsupported')" :disabled="canShare">
                        <UButton :label="t('room.share')" icon="i-mdi-monitor-share" :loading="capturing"
                            :disabled="!canShare" @click="requestShare" />
                    </UTooltip>
                    <UButton :label="t('room.leave')" icon="i-mdi-logout" color="neutral" variant="ghost"
                        @click="room.leave()" />
                </div>
            </header>

            <SettingsDataSyncRoomErrorAlert v-if="error" :error="error" class="p-3"
                @close="room.error.value = undefined" />

            <main ref="stage" class="relative min-h-0 flex-1 bg-black">
                <template v-if="stream">
                    <!-- Own preview is always muted, otherwise the shared audio would echo -->
                    <video ref="video" class="size-full object-contain" autoplay playsinline
                        :muted="isPresenting || muted" :srcObject.prop="stream" @resize="updateResolution"
                        @loadedmetadata="onLoadedMetadata" />
                    <!-- Inside the stage so it also shows in fullscreen. Keyed: a new share starts from scratch -->
                    <div v-if="showStats" class="pointer-events-none absolute inset-x-3 top-3 bottom-16 flex items-start">
                        <ScreenshareStatsPanel :key="stream.id" class="pointer-events-auto" :sending="isPresenting"
                            :get-links="() => room.getVideoLinks()" @close="showStats = false" />
                    </div>
                    <div class="absolute inset-x-3 bottom-3 flex items-center gap-2">
                        <UBadge v-if="isPresenting" :label="t('room.presenting')" icon="i-mdi-record-circle"
                            color="error" size="lg" />
                        <UBadge v-if="resolution" :label="resolution" color="neutral" size="lg" class="tabular-nums" />
                        <UButton class="ms-auto" icon="i-mdi-chart-line" :color="showStats ? 'primary' : 'neutral'"
                            :aria-label="t('room.stats')" :title="t('room.stats')" :aria-pressed="showStats"
                            @click="showStats = !showStats" />
                        <UButton v-if="!isPresenting && hasAudio" color="neutral"
                            :icon="muted ? 'i-mdi-volume-off' : 'i-mdi-volume-high'"
                            :aria-label="muted ? t('room.unmute') : t('room.mute')" @click="muted = !muted" />
                        <UButton color="neutral"
                            :icon="fullscreen ? 'i-mdi-fullscreen-exit' : 'i-mdi-fullscreen'"
                            :aria-label="t('room.fullscreen')" @click="toggleFullscreen" />
                    </div>
                </template>

                <div v-else class="flex size-full flex-col items-center justify-center gap-3 p-6 text-center text-white">
                    <UIcon :name="remotePresenter ? 'i-mdi-loading' : 'i-mdi-monitor'" class="size-14 opacity-60"
                        :class="{ 'animate-spin': remotePresenter }" />
                    <p class="text-lg font-semibold">
                        {{ remotePresenter ? t('room.loading') : t('room.empty') }}
                    </p>
                    <p v-if="peerIds.length === 0" class="max-w-md text-sm opacity-70">{{ t('room.alone') }}</p>
                </div>
            </main>
        </template>

        <UModal v-model:open="confirmOpen" :title="t('replace.title')" :description="t('replace.text')"
            :ui="{ footer: 'justify-end' }" @update:open="open => { if (!open) discardPending() }">
            <template #footer>
                <UButton :label="t('replace.cancel')" color="neutral" variant="ghost"
                    @click="confirmOpen = false; discardPending()" />
                <UButton :label="t('replace.confirm')" icon="i-mdi-monitor-share" @click="confirmReplace" />
            </template>
        </UModal>
    </div>
</template>

<script lang="ts" setup>
import { P2PError } from '~/lib/p2p/p2p'
import { captureScreen, ScreenShareRoom, stopStream } from '~/lib/p2p/screenShare'

// Unlisted: no navigation around it, no links to it, no indexing
definePageMeta({ layout: false })

const { t } = useI18n()
const toast = useToast()
const route = useRoute()
const router = useRouter()
const { copied, copy } = useCopyToClipboard()

useSeoMeta({
    title: () => t('title'),
    ogTitle: () => t('title'),
    description: () => t('subtitle'),
    ogDescription: () => t('subtitle'),
    robots: 'noindex, nofollow',
})

const room = new ScreenShareRoom(() => {
    toast.add({ title: t('toast.replaced'), icon: 'i-mdi-monitor-off', color: 'warning' })
})
const { code, error, peerIds, isPresenting, remotePresenter, stream } = room

// --- Entering ---------------------------------------------------------------
const joinCode = ref('')
const entering = ref(false)

async function enter(op: () => Promise<void>) {
    if (entering.value) return
    entering.value = true
    try {
        await op()
        joinCode.value = ''
    } catch (e) {
        console.error(e)
        room.error.value = P2PError.from(e)
    } finally {
        entering.value = false
    }
}

const roomUrl = computed(() => code.value ? `${window.location.origin}${route.path}#${code.value}` : '')

const canShare = ref(false)

onMounted(() => {
    canShare.value = typeof navigator.mediaDevices?.getDisplayMedia === 'function'
    document.addEventListener('fullscreenchange', onFullscreenChange)
    // Room link: join and drop the hash. Watched because opening another link in this tab does not reload the page
    watch(() => route.hash, (hash) => {
        if (hash.length < 2) return
        router.replace({ query: route.query, hash: '' })
        void enter(() => room.join(hash))
    }, { immediate: true })
})

onBeforeUnmount(() => {
    document.removeEventListener('fullscreenchange', onFullscreenChange)
    discardPending()
    void room.leave()
})

// --- Sharing ----------------------------------------------------------------
const confirmOpen = ref(false)
const capturing = ref(false)
/** Captured, but someone else started presenting while the browser's picker was open. */
let pending: MediaStream | undefined

function discardPending() {
    if (pending) stopStream(pending)
    pending = undefined
}

function requestShare() {
    if (remotePresenter.value) confirmOpen.value = true
    else void share()
}

function confirmReplace() {
    const captured = pending
    pending = undefined
    confirmOpen.value = false
    if (captured) void room.present(captured)
    else void share(remotePresenter.value?.shareId)
}

/** @param replacing share the user already agreed to replace */
async function share(replacing?: string) {
    if (capturing.value) return
    capturing.value = true
    const roomCode = code.value
    try {
        const captured = await captureScreen()
        if (!roomCode || code.value !== roomCode) {
            stopStream(captured)
            return
        }
        const current = remotePresenter.value
        if (current && current.shareId !== replacing) {
            pending = captured
            confirmOpen.value = true
            return
        }
        await room.present(captured)
    } catch (e) {
        // The user closed the picker
        if (e instanceof DOMException && e.name === 'NotAllowedError') return
        console.error(e)
        toast.add({ title: t('toast.captureFailed'), icon: 'i-mdi-alert-outline', color: 'error' })
    } finally {
        capturing.value = false
    }
}

watch(code, () => {
    confirmOpen.value = false
    discardPending()
})

// --- Player -----------------------------------------------------------------
const stage = useTemplateRef<HTMLElement>('stage')
const video = useTemplateRef<HTMLVideoElement>('video')
const muted = ref(false)
const hasAudio = ref(false)
const resolution = ref('')
const fullscreen = ref(false)
const showStats = ref(false)

watch(stream, () => {
    resolution.value = ''
    hasAudio.value = false
})

function updateResolution() {
    const el = video.value
    resolution.value = el?.videoWidth ? `${el.videoWidth}×${el.videoHeight}` : ''
}

async function onLoadedMetadata() {
    updateResolution()
    hasAudio.value = (stream.value?.getAudioTracks().length ?? 0) > 0
    try {
        await video.value?.play()
    } catch (e) {
        // Autoplay with sound needs a click first: start muted, the user can unmute
        if (!(e instanceof DOMException) || e.name !== 'NotAllowedError' || muted.value) return
        muted.value = true
        await nextTick()
        await video.value?.play().catch(console.error)
    }
}

function onFullscreenChange() {
    fullscreen.value = document.fullscreenElement !== null
}

async function toggleFullscreen() {
    try {
        if (document.fullscreenElement) await document.exitFullscreen()
        else await stage.value?.requestFullscreen()
    } catch (e) {
        console.error(e)
    }
}
</script>

<i18n src="./screenshare.i18n.json"></i18n>
