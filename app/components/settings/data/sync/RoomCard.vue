<template>
    <div class="room d-flex flex-column ga-3">
        <!-- Room: QR code for the host, room code for guests -->
        <section class="room-panel" :class="isHost ? 'room-panel--host' : 'room-panel--guest'">
            <div class="d-flex align-center ga-2 mb-5">
                <span class="role-pill">
                    <v-icon :icon="isHost ? 'mdi-crown-outline' : 'mdi-cellphone-link'" size="18" />
                    {{ isHost ? t('room.host') : t('room.client') }}
                </span>
                <span class="text-overline room-label">{{ t('room.title') }}</span>
                <v-spacer />
                <span class="status-pill" :class="syncing ? 'status-pill--syncing' : 'status-pill--connected'"
                    role="status">
                    <span class="status-dot" />
                    {{ syncing ? t('sync.syncing') : t('room.connected') }}
                </span>
            </div>

            <div v-if="isHost" class="room-share">
                <div class="qr-frame">
                    <img v-if="qrDataUrl" :src="qrDataUrl" :alt="t('room.qrAlt')" width="176" height="176">
                    <v-skeleton-loader v-else type="image" width="176" height="176" />
                </div>
                <div class="flex-grow-1 overflow-hidden">
                    <h2 class="panel-title">{{ t('room.scanTitle') }}</h2>
                    <p class="panel-text mb-4">{{ t('room.scanSubtitle') }}</p>
                    <div class="code-label">{{ t('room.code') }}</div>
                    <code class="code-value">{{ code }}</code>
                    <div class="btn-group mt-4">
                        <v-btn class="m3-btn group-btn group-btn--start" color="primary" variant="flat"
                            :prepend-icon="copied === 'code' ? 'mdi-check' : 'mdi-content-copy'"
                            @click="copy('code', code)">
                            {{ t('room.copy') }}
                        </v-btn>
                        <v-btn class="m3-btn group-btn group-btn--end" color="primary" variant="flat"
                            :prepend-icon="copied === 'link' ? 'mdi-check' : 'mdi-link-variant'"
                            @click="copy('link', joinUrl)">
                            {{ t('room.copyLink') }}
                        </v-btn>
                    </div>
                </div>
            </div>

            <div v-else class="d-flex align-center ga-4">
                <ExpressiveUiShape shape="cookie6" :size="56" color="secondary" variant="filled">
                    <v-icon icon="mdi-link-variant" size="26" />
                </ExpressiveUiShape>
                <div class="overflow-hidden">
                    <div class="code-label">{{ t('room.code') }}</div>
                    <code class="code-value">{{ code }}</code>
                </div>
            </div>
        </section>

        <!-- Devices -->
        <section class="room-section">
            <div class="section-head">
                <h3 class="section-title">{{ t('room.devices') }}</h3>
                <span class="count-badge">{{ peers.length }}</span>
            </div>

            <div v-if="peers.length === 0" class="empty-peers">
                <ExpressiveUiShape morph spin :size="36" color="primary" variant="filled" />
                <span class="text-body-1">
                    {{ isHost ? t('room.waitingClients') : t('room.waitingHost') }}
                </span>
            </div>

            <TransitionGroup v-else tag="ul" name="m3-list" class="device-list">
                <li v-for="peer in peers" :key="peer.id" class="device-item">
                    <ExpressiveUiShape shape="cookie4" :size="44" color="primary">
                        <v-icon icon="mdi-devices" size="22" />
                    </ExpressiveUiShape>
                    <div class="flex-grow-1 overflow-hidden text-body-1 font-weight-medium text-truncate">
                        {{ t('room.device', { id: peer.id.slice(0, 8) }) }}
                    </div>
                    <v-tooltip :text="t('ping.label')" location="top">
                        <template #activator="{ props: tooltipProps }">
                            <v-chip v-bind="tooltipProps" :color="pingColor(peer.ping)"
                                :prepend-icon="pingIcon(peer.ping)" variant="tonal" rounded="pill" class="ping-chip">
                                {{ pingText(peer.ping) }}
                            </v-chip>
                        </template>
                    </v-tooltip>
                </li>
            </TransitionGroup>
        </section>

        <!-- Progress -->
        <Transition name="m3-pop">
            <section v-if="progress.length" class="room-section">
                <div class="d-flex align-end ga-4 mb-5">
                    <div class="flex-grow-1">
                        <div class="phase-steps" aria-hidden="true">
                            <span v-for="n in 2" :key="n" class="phase-step"
                                :class="{ 'is-done': n < step, 'is-current': n === step && !finished, 'is-finished': finished }" />
                        </div>
                        <h3 class="section-title mt-3">
                            {{ phase ? t(`sync.phase.${isHost ? 'host' : 'guest'}.${phase}`) : t('sync.progress') }}
                        </h3>
                    </div>
                    <div class="overall" :class="{ 'is-complete': overall >= 100 }">
                        {{ overall }}<span>%</span>
                    </div>
                </div>

                <div class="d-flex flex-column ga-4">
                    <div v-for="db in progress" :key="db.name">
                        <div class="d-flex align-center text-body-2 mb-2">
                            <span class="font-weight-medium">{{ t(`sync.databases.${db.name}`) }}</span>
                            <v-spacer />
                            <span class="progress-count">
                                {{ db.started ? `${db.done} / ${db.total}` : t('sync.waiting') }}
                            </span>
                        </div>
                        <ExpressiveUiWavyProgress :value="percent(db)" :animated="syncing"
                            :aria-label="t(`sync.databases.${db.name}`)" />
                    </div>
                </div>
            </section>
        </Transition>

        <!-- Actions -->
        <div class="room-actions">
            <v-btn class="m3-btn m3-btn--lg" variant="tonal" color="error" prepend-icon="mdi-logout"
                :disabled="syncing" @click="emit('leave')">
                {{ t('room.leave') }}
            </v-btn>
            <v-btn v-if="isHost" class="m3-btn m3-btn--xl sync-btn" variant="flat" color="primary"
                :disabled="syncing || peers.length === 0" @click="emit('sync')">
                <template #prepend>
                    <v-icon icon="mdi-sync" :class="{ 'icon-spin': syncing }" />
                </template>
                {{ syncing ? t('sync.syncing') : t('sync.start') }}
            </v-btn>
        </div>
    </div>
</template>

<script lang="ts" setup>
import QRCode from 'qrcode'

type DbProgress = { name: string, done: number, total: number, started: boolean }

const props = withDefaults(defineProps<{
    isHost: boolean
    code: string
    peers: { id: string, ping: number }[]
    syncing?: boolean
    progress?: DbProgress[]
    phase?: 'collect' | 'distribute' | null
}>(), {
    phase: null,
    syncing: false,
    progress: () => [],
})

const emit = defineEmits<{
    leave: []
    sync: []
}>()

const { t } = useI18n()

const copied = ref<'code' | 'link' | null>(null)
const qrDataUrl = ref('')

const joinUrl = computed(() => props.code
    ? `${window.location.origin}${window.location.pathname}#${props.code}`
    : '')

watch(joinUrl, async (url) => {
    qrDataUrl.value = url ? await QRCode.toDataURL(url, { width: 352, margin: 1 }) : ''
}, { immediate: true })

/** Current step of the two-phase sync; past both steps once the sync is over. */
const step = computed(() => props.phase === 'collect' ? 1 : props.phase === 'distribute' ? 2 : 3)
const finished = computed(() => !props.phase)

const overall = computed(() => {
    const started = props.progress.filter(p => p.started)
    if (!started.length) return 0
    const total = started.reduce((s, p) => s + p.total, 0)
    const done = started.reduce((s, p) => s + Math.min(p.done, p.total), 0)
    return total === 0 ? 100 : Math.min(100, Math.round((done / total) * 100))
})

function percent(p: DbProgress) {
    if (!p.started) return 0
    return p.total === 0 ? 100 : Math.min(100, Math.round((p.done / p.total) * 100))
}

function pingColor(ping: number) {
    if (ping < 0) return 'error'
    if (ping === 0) return undefined
    if (ping < 100) return 'success'
    if (ping < 300) return 'warning'
    return 'error'
}

function pingIcon(ping: number) {
    if (ping < 0) return 'mdi-wifi-off'
    if (ping === 0) return 'mdi-wifi-sync'
    if (ping < 100) return 'mdi-wifi-strength-4'
    if (ping < 300) return 'mdi-wifi-strength-2'
    return 'mdi-wifi-strength-1'
}

function pingText(ping: number) {
    if (ping < 0) return t('ping.timeout')
    if (ping === 0) return '…'
    return `${ping} ms`
}

async function copy(kind: 'code' | 'link', text: string) {
    try {
        await navigator.clipboard.writeText(text)
        copied.value = kind
        setTimeout(() => { copied.value = null }, 1500)
    } catch {
        // Clipboard unavailable; the code is still visible on screen.
    }
}
</script>

<style scoped>
/* Room panel */
.room-panel {
    padding: 28px;
    border-radius: 48px 48px 16px 16px;
}

.room-panel--host {
    background: var(--m3-primary-container);
    color: var(--m3-on-primary-container);
}

.room-panel--guest {
    background: var(--m3-secondary-container);
    color: var(--m3-on-secondary-container);
}

.role-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 14px 6px 10px;
    border-radius: 999px;
    background: rgb(var(--v-theme-surface));
    font-size: 0.8125rem;
    font-weight: 700;
}

.status-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 6px 14px;
    border-radius: 999px;
    font-size: 0.8125rem;
    font-weight: 700;
    background: var(--m3-surface-container-high);
    color: rgba(var(--v-theme-on-surface), 0.8);
    transition: background-color 0.3s, color 0.3s;
}

.status-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: currentColor;
}

.status-pill--connected {
    background: color-mix(in srgb, rgb(var(--v-theme-success)) 18%, rgb(var(--v-theme-surface)));
    color: rgb(var(--v-theme-success));
}

.status-pill--syncing {
    background: var(--m3-primary-container);
    color: rgb(var(--v-theme-primary));
}

.status-pill--connected .status-dot,
.status-pill--syncing .status-dot {
    animation: m3-pulse 1.4s ease-in-out infinite;
}

@keyframes m3-pulse {
    50% {
        transform: scale(1.6);
        opacity: 0.5;
    }
}

.room-label {
    opacity: 0.7;
    font-weight: 700;
}

.room-share {
    display: flex;
    align-items: center;
    gap: 28px;
}

.qr-frame {
    flex-shrink: 0;
    padding: 14px;
    line-height: 0;
    border-radius: 32px;
    background: #fff;
    transform: rotate(-3deg);
    box-shadow: 0 10px 30px -12px rgba(0, 0, 0, 0.35);
    transition: transform 0.6s var(--m3-spring), border-radius 0.6s var(--m3-spring);
}

.qr-frame img {
    border-radius: 12px;
}

.qr-frame:hover {
    transform: rotate(0) scale(1.04);
    border-radius: 24px;
}

.panel-title {
    font-size: 1.75rem;
    line-height: 1.15;
    font-weight: 800;
    letter-spacing: -0.02em;
    margin-bottom: 6px;
}

.panel-text {
    opacity: 0.85;
    line-height: 1.5;
}

.code-label {
    font-size: 0.75rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    opacity: 0.7;
    margin-bottom: 2px;
}

.code-value {
    display: block;
    font-family: 'JetBrains Mono', ui-monospace, monospace;
    font-size: 1.0625rem;
    font-weight: 700;
    word-break: break-all;
    background: none;
    padding: 0;
    color: inherit;
}

/* Connected button group: outer corners round, inner corners tight */
.btn-group {
    display: flex;
    flex-wrap: wrap;
    gap: 2px;
}

.btn-group .group-btn {
    --v-btn-height: 44px;
    flex: 1 1 auto;
}

.btn-group .group-btn--start {
    border-radius: 22px 8px 8px 22px !important;
}

.btn-group .group-btn--end {
    border-radius: 8px 22px 22px 8px !important;
}

.btn-group .group-btn:active,
.btn-group .group-btn:hover {
    border-radius: 22px !important;
}

/* Sections */
.room-section {
    padding: 24px;
    border-radius: 16px;
    background: var(--m3-surface-container);
}

.section-head {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 16px;
}

.section-title {
    font-size: 1.25rem;
    font-weight: 800;
    letter-spacing: -0.015em;
    line-height: 1.25;
}

.count-badge {
    display: inline-grid;
    place-items: center;
    min-width: 28px;
    height: 28px;
    padding: 0 8px;
    border-radius: 999px;
    background: rgb(var(--v-theme-primary));
    color: rgb(var(--v-theme-on-primary));
    font-size: 0.8125rem;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
}

.empty-peers {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 20px;
    border-radius: 24px;
    background: var(--m3-surface-container-high);
    color: rgba(var(--v-theme-on-surface), 0.75);
}

/* Segmented list: grouped items share tight inner corners */
.device-list {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 3px;
    padding: 0;
}

.device-item {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 12px 14px;
    border-radius: 8px;
    background: var(--m3-surface-container-high);
    transition: border-radius 0.5s var(--m3-spring), transform 0.5s var(--m3-spring);
}

.device-item:first-child {
    border-top-left-radius: 28px;
    border-top-right-radius: 28px;
}

.device-item:last-child {
    border-bottom-left-radius: 28px;
    border-bottom-right-radius: 28px;
}

.device-item:hover {
    border-radius: 28px;
    --shape-rotate: 45deg;
}

.ping-chip {
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    flex-shrink: 0;
}

/* Progress */
.phase-steps {
    display: flex;
    gap: 6px;
}

.phase-step {
    height: 8px;
    width: 32px;
    border-radius: 999px;
    background: var(--m3-primary-container);
    transition: width 0.6s var(--m3-spring), background-color 0.3s;
}

.phase-step.is-done {
    background: rgb(var(--v-theme-primary));
}

.phase-step.is-current {
    width: 72px;
    background: rgb(var(--v-theme-primary));
}

.phase-step.is-finished {
    background: rgb(var(--v-theme-success));
}

.overall {
    font-size: 3.25rem;
    line-height: 1;
    font-weight: 900;
    letter-spacing: -0.04em;
    font-variant-numeric: tabular-nums;
    color: rgb(var(--v-theme-primary));
    transition: color 0.3s;
}

.overall span {
    font-size: 1.5rem;
    font-weight: 800;
    margin-left: 2px;
}

.overall.is-complete {
    color: rgb(var(--v-theme-success));
}

.progress-count {
    font-variant-numeric: tabular-nums;
    opacity: 0.7;
}

/* Actions */
.room-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    padding-top: 8px;
}

.sync-btn {
    margin-left: auto;
}

.icon-spin {
    animation: icon-spin 1s linear infinite;
}

@keyframes icon-spin {
    to {
        transform: rotate(360deg);
    }
}

/* List enter/leave */
.m3-list-enter-active,
.m3-list-leave-active {
    transition: opacity 0.3s, transform 0.5s var(--m3-spring);
}

.m3-list-enter-from,
.m3-list-leave-to {
    opacity: 0;
    transform: scale(0.9);
}

@media (max-width: 599px) {
    .room-panel {
        padding: 24px 20px;
        border-radius: 40px 40px 16px 16px;
    }

    .room-share {
        flex-direction: column;
        text-align: center;
    }

    .btn-group {
        justify-content: center;
    }

    .room-section {
        padding: 20px 16px;
    }

    .overall {
        font-size: 2.5rem;
    }

    .room-actions {
        flex-direction: column-reverse;
        align-items: stretch;
    }

    .sync-btn {
        margin-left: 0;
    }
}

@media (prefers-reduced-motion: reduce) {

    .icon-spin {
        animation: none !important;
    }
}
</style>

<i18n src="./RoomCard.i18n.json"></i18n>
