<template>
    <div class="connect-grid">
        <section class="tile tile--host">
            <ExpressiveUiShape shape="cookie9" :size="72" color="primary" variant="filled">
                <v-icon icon="mdi-qrcode" size="34" />
            </ExpressiveUiShape>
            <div>
                <h2 class="tile-title">{{ t('setup.hostTitle') }}</h2>
                <p class="tile-text">{{ t('setup.hostSubtitle') }}</p>
            </div>
            <v-btn class="m3-btn m3-btn--xl mt-auto" color="primary" variant="flat" prepend-icon="mdi-sync" block
                @click="emit('create')">
                {{ t('setup.create') }}
            </v-btn>
        </section>

        <div class="or-badge" aria-hidden="true">
            <span>{{ t('setup.or') }}</span>
        </div>

        <section class="tile tile--join">
            <ExpressiveUiShape shape="flower" :size="72" color="secondary" variant="filled">
                <v-icon icon="mdi-key-variant" size="32" />
            </ExpressiveUiShape>
            <div>
                <h2 class="tile-title">{{ t('setup.clientTitle') }}</h2>
                <p class="tile-text">{{ t('setup.clientSubtitle') }}</p>
            </div>
            <v-form class="join-form mt-auto" @submit.prevent="emit('join', joinCode.trim())">
                <v-text-field v-model="joinCode" :placeholder="t('setup.roomCode')" :aria-label="t('setup.roomCode')"
                    prepend-inner-icon="mdi-key-outline" variant="solo" flat rounded="pill" bg-color="surface"
                    autocomplete="off" hide-details class="join-field" />
                <v-btn type="submit" class="m3-btn m3-btn--lg" color="secondary" variant="flat"
                    append-icon="mdi-arrow-right" :disabled="!joinCode.trim()">
                    {{ t('setup.join') }}
                </v-btn>
            </v-form>
        </section>
    </div>
</template>

<script lang="ts" setup>
const { t } = useI18n()

const emit = defineEmits<{
    create: []
    join: [code: string]
}>()

const joinCode = defineModel<string>('code', { default: '' })
</script>

<style scoped>
.connect-grid {
    display: grid;
    grid-template-columns: 1fr 0 1fr;
    column-gap: 6px;
}

.tile {
    display: flex;
    flex-direction: column;
    gap: 20px;
    padding: 32px 28px 28px;
    min-height: 340px;
    transition: border-radius 0.6s var(--m3-spring), transform 0.6s var(--m3-spring);
}

.tile:hover {
    border-radius: 48px;
    --shape-rotate: 60deg;
}

.tile--host {
    border-radius: 48px 16px 16px 48px;
    background: var(--m3-primary-container);
    color: var(--m3-on-primary-container);
}

.tile--join {
    border-radius: 16px 48px 48px 16px;
    background: var(--m3-secondary-container);
    color: var(--m3-on-secondary-container);
}

.tile-title {
    font-size: 1.625rem;
    line-height: 1.15;
    font-weight: 800;
    letter-spacing: -0.02em;
    margin-bottom: 8px;
}

.tile-text {
    font-size: 0.95rem;
    line-height: 1.5;
    opacity: 0.85;
}

.or-badge {
    align-self: center;
    justify-self: center;
    z-index: 1;
    display: grid;
    place-items: center;
    width: 56px;
    height: 56px;
    border-radius: 50%;
    background: rgb(var(--v-theme-surface));
    border: 6px solid rgb(var(--v-theme-background));
    font-size: 0.75rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: rgba(var(--v-theme-on-surface), 0.7);
    transition: transform 0.6s var(--m3-spring), border-radius 0.6s var(--m3-spring);
}

.connect-grid:hover .or-badge {
    transform: rotate(-12deg) scale(1.08);
    border-radius: 18px;
}

.join-form {
    display: flex;
    gap: 8px;
    align-items: center;
}

.join-field :deep(.v-field) {
    height: 52px;
}

@media (max-width: 719px) {
    .connect-grid {
        grid-template-columns: 1fr;
        grid-template-rows: auto 0 auto;
        row-gap: 6px;
    }

    .tile {
        min-height: 0;
        padding: 28px 24px 24px;
    }

    .tile--host {
        border-radius: 40px 40px 16px 16px;
    }

    .tile--join {
        border-radius: 16px 16px 40px 40px;
    }

    .tile:hover {
        border-radius: 40px;
    }
}

@media (max-width: 420px) {
    .join-form {
        flex-direction: column;
        align-items: stretch;
    }
}
</style>

<i18n src="./ConnectJoin.i18n.json"></i18n>
