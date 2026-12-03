<template>
    <div class="grid items-stretch gap-4 md:grid-cols-[1fr_auto_1fr]">
        <UPageCard :title="t('setup.hostTitle')" :description="t('setup.hostSubtitle')" icon="i-mdi-qrcode"
            variant="soft" class="bg-primary/10" :ui="{ container: 'h-full', leadingIcon: 'size-10 text-primary', title: 'text-xl' }">
            <UButton :label="t('setup.create')" icon="i-mdi-sync" size="xl" block class="mt-auto"
                @click="emit('create')" />
        </UPageCard>

        <USeparator :label="t('setup.or')" orientation="vertical" class="hidden md:flex" />
        <USeparator :label="t('setup.or')" class="md:hidden" />

        <UPageCard :title="t('setup.clientTitle')" :description="t('setup.clientSubtitle')" icon="i-mdi-key-variant"
            variant="soft" class="bg-secondary/10" :ui="{ container: 'h-full', leadingIcon: 'size-10 text-secondary', title: 'text-xl' }">
            <form class="mt-auto flex flex-col gap-2 sm:flex-row" @submit.prevent="emit('join', joinCode.trim())">
                <UInput v-model="joinCode" :placeholder="t('setup.roomCode')" :aria-label="t('setup.roomCode')"
                    icon="i-mdi-key-outline" autocomplete="off" size="xl" class="flex-1" />
                <UButton type="submit" :label="t('setup.join')" trailing-icon="i-mdi-arrow-right" color="secondary"
                    size="xl" :disabled="!joinCode.trim()" />
            </form>
        </UPageCard>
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

<i18n src="./ConnectJoin.i18n.json"></i18n>
