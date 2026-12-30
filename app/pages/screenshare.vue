<template>
    <div class="relative flex h-dvh flex-col" :class="{ 'cursor-none': !controlsVisible }">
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
            <!-- Floats over the video, so hiding it does not resize the picture -->
            <header
                class="flex flex-wrap items-center gap-2 border-b border-default bg-default p-3 transition-opacity duration-300"
                :class="[stream && 'absolute inset-x-0 top-0 z-10', !controlsVisible && 'pointer-events-none opacity-0']">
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

            <SettingsDataSyncRoomErrorAlert v-if="error" :error="error"
                :class="['p-3', stream && 'absolute inset-x-0 bottom-16 z-10 bg-default']"
                @close="room.error.value = undefined" />

            <main ref="stage" class="relative min-h-0 flex-1 bg-black">
                <template v-if="stream">
                    <!-- Own preview is always muted, otherwise the shared audio would echo -->
                    <video ref="video" class="size-full object-contain" autoplay playsinline
                        :muted="isPresenting || muted || boost > 0" :srcObject.prop="stream"
                        :volume.prop="Math.min(volume, 1)" @resize="updateResolution"
                        @loadedmetadata="onLoadedMetadata" />
                    <!-- Inside the stage so it also shows in fullscreen. Keyed: a new share starts from scratch -->
                    <div v-if="showStats" class="pointer-events-none absolute inset-x-3 bottom-16 flex items-end"
                        :class="fullscreen ? 'top-3' : 'top-20'">
                        <ScreenshareStatsPanel :key="stream.id" class="pointer-events-auto" :sending="isPresenting"
                            :get-links="() => room.getVideoLinks()" @close="showStats = false" />
                    </div>
                    <div class="absolute inset-x-3 bottom-3 flex items-center gap-2 transition-opacity duration-300"
                        :class="{ 'pointer-events-none opacity-0': !controlsVisible }">
                        <UBadge v-if="isPresenting" :label="t('room.presenting')" icon="i-mdi-record-circle"
                            color="error" variant="solid" size="lg" />
                        <UBadge v-if="resolution" :label="resolution" color="neutral" variant="solid" size="lg"
                            class="bg-black/80 text-white tabular-nums backdrop-blur" />
                        <UButton class="ms-auto" icon="i-mdi-chart-line" variant="solid"
                            :color="showStats ? 'primary' : 'neutral'" :class="{ [OVERLAY_BUTTON]: !showStats }"
                            :aria-label="t('room.stats')" :title="t('room.stats')" :aria-pressed="showStats"
                            @click="showStats = !showStats" />
                        <div v-if="!isPresenting && hasAudio"
                            class="flex items-center rounded-md bg-black/80 backdrop-blur"
                            :class="{ 'pe-3': canSetVolume }">
                            <UButton color="neutral" variant="link" :icon="volumeIcon"
                                class="text-white hover:text-white/75 active:text-white/75"
                                :aria-label="silent ? t('room.unmute') : t('room.mute')" @click="toggleMute" />
                            <template v-if="canSetVolume">
                                <USlider :model-value="volumePercent" :min="0" :max="MAX_VOLUME_PERCENT" :step="5"
                                    size="sm" class="w-20 sm:w-36" :ui="{ track: 'bg-white/30' }"
                                    :aria-label="t('room.volume')" :aria-valuetext="`${volumePercent}%`"
                                    @update:model-value="setVolume" @change="rememberVolume" />
                                <span class="w-11 text-end text-xs tabular-nums" aria-hidden="true"
                                    :class="volumePercent > 100 ? 'text-amber-400' : 'text-white'">{{ volumePercent }}%</span>
                            </template>
                        </div>
                        <UButton color="neutral" variant="solid" :class="OVERLAY_BUTTON"
                            :icon="fullscreen ? 'i-mdi-fullscreen-exit' : 'i-mdi-fullscreen'"
                            :aria-label="t('room.fullscreen')" @click="toggleFullscreen" />
                    </div>
                </template>

                <div v-else
                    class="flex size-full flex-col items-center justify-center gap-3 p-6 text-center text-white">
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
import { AudioBoost } from '~/lib/audioBoost'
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
    canSetVolume.value = supportsVolume()
    document.addEventListener('fullscreenchange', onFullscreenChange)
    for (const type of ACTIVITY_EVENTS) window.addEventListener(type, onActivity)
    // Room link: join and drop the hash. Watched because opening another link in this tab does not reload the page
    watch(() => route.hash, (hash) => {
        if (hash.length < 2) return
        router.replace({ query: route.query, hash: '' })
        void enter(() => room.join(hash))
    }, { immediate: true })
})

onBeforeUnmount(() => {
    document.removeEventListener('fullscreenchange', onFullscreenChange)
    for (const type of ACTIVITY_EVENTS) window.removeEventListener(type, onActivity)
    clearTimeout(idleTimer)
    audioBoost.close()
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
/** Same look in every theme: these sit on top of the video, not on the page. */
const OVERLAY_BUTTON = 'bg-black/80 text-white backdrop-blur hover:bg-black/60 active:bg-black/60'

watch(stream, () => {
    resolution.value = ''
    hasAudio.value = false
    wake()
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

// --- Volume -----------------------------------------------------------------
/** Above 100% the audio is amplified beyond what the presenter sends. */
const MAX_VOLUME_PERCENT = 200
/** 1 is the volume of the transmission. */
const volume = ref(1)
const canSetVolume = ref(false)
/** Where unmuting goes back to after the slider was dragged down to zero. */
let audibleVolume = 1

const silent = computed(() => muted.value || volume.value === 0)
const volumePercent = computed(() => silent.value ? 0 : Math.round(volume.value * 100))
/** Amplification in use, or 0 while the video element plays the audio by itself. */
const boost = computed(() => !isPresenting.value && hasAudio.value && !muted.value && volume.value > 1 ? volume.value : 0)
const audioBoost = new AudioBoost()

watch([stream, boost], ([current, factor]) => {
    if (current && factor) audioBoost.play(current, factor)
    else audioBoost.stop()
})

const volumeIcon = computed(() => {
    if (silent.value) return 'i-mdi-volume-off'
    return volume.value < 0.5 ? 'i-mdi-volume-medium' : 'i-mdi-volume-high'
})

/** iOS ignores changes to the volume: only the device buttons control it. */
function supportsVolume() {
    const probe = document.createElement('video')
    probe.volume = 0.5
    return probe.volume === 0.5
}

function setVolume(percent?: number) {
    if (percent === undefined) return
    volume.value = percent / 100
    muted.value = false
}

/** Only once the drag ends, so the values it passes through are not remembered. */
function rememberVolume() {
    if (volume.value > 0) audibleVolume = volume.value
}

function toggleMute() {
    if (!silent.value) {
        muted.value = true
        return
    }
    muted.value = false
    if (volume.value === 0) volume.value = audibleVolume
}

// --- Hiding the controls while idle -----------------------------------------
const IDLE_MS = 3000
const ACTIVITY_EVENTS = ['pointermove', 'pointerdown', 'click', 'keydown'] as const
const awake = ref(true)
const controlsVisible = computed(() => !stream.value || awake.value)
let idleTimer: ReturnType<typeof setTimeout> | undefined
let lastPosition = ''

function wake() {
    awake.value = true
    clearTimeout(idleTimer)
    idleTimer = setTimeout(() => { awake.value = false }, IDLE_MS)
}

function onActivity(event: Event) {
    if (event instanceof PointerEvent) {
        // Only the final click reveals them on touch, otherwise the same tap would also press a hidden button
        if (event.pointerType === 'touch' && event.type !== 'click' && !awake.value) return
        // Browsers may fire a move without the mouse moving, when the page changes under it
        if (event.type === 'pointermove') {
            const position = `${event.screenX},${event.screenY}`
            if (position === lastPosition) return
            lastPosition = position
        }
    }
    wake()
}

// --- Fullscreen -------------------------------------------------------------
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
