<template>
    <UFormField :label="t('session.label')">
        <USelectMenu v-model="model" :items="items" value-key="value" icon="i-mdi-folder-outline" class="w-full">
            <template #content-bottom>
                <USeparator />
                <UButton :label="t('sessions.create')" icon="i-mdi-plus" color="neutral" variant="ghost" block
                    class="justify-start" @click="openCreateDialog = true" />
            </template>
        </USelectMenu>
        <SessionCreateRenameDialog v-model="openCreateDialog" form-mode="create" />
    </UFormField>
</template>

<script setup lang="ts">
import { useSessionsStore } from '~/stores/db/sessions';

const props = defineProps<{
    excludedIds?: string[]
    showAllOption?: boolean
}>()

const model = defineModel<string>()

const { t } = useI18n()
const sessionStore = useSessionsStore()

const openCreateDialog = ref(false)
const items = computed(() => {
    const all = sessionStore.sessions
        .filter(it => it.id && !props.excludedIds?.includes(it.id))
        .map(it => ({ label: it.name, value: it.id }))

    if (props.showAllOption) {
        all.unshift({ label: t('sessions.all'), value: ALL_SESSIONS })
    }

    return all
})
</script>
