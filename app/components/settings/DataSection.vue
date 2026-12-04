<template>
    <section class="flex flex-col gap-4">
        <SettingsDialogImport v-model="importDialog" />
        <SettingsDialogExport v-model="exportDialog" />
        <SettingsDialogResetData v-model="resetDialog" />
        <SettingsDialogCleanDatabase v-model="cleanDialog" />

        <UPageCard :title="t('title')" :description="t('subtitle')" icon="i-mdi-database-outline" variant="subtle"
            :ui="{ leadingIcon: 'text-secondary' }">
            <div class="flex flex-col gap-3">
                <!-- Featured: device sync -->
                <UPageCard :to="localePath('/settings/data/sync')" :title="t('sync.title')"
                    :description="t('sync.subtitle')" icon="i-mdi-sync" orientation="horizontal" variant="soft"
                    highlight spotlight :ui="{ leadingIcon: 'size-8 text-primary', title: 'text-lg' }">
                    <UIcon name="i-mdi-arrow-right" class="hidden size-6 justify-self-end text-primary sm:block" />
                </UPageCard>

                <UPageCard v-for="action in transferActions" :key="action.key" :title="t(action.title)"
                    :description="t(action.subtitle)" :icon="action.icon" orientation="horizontal" variant="outline">
                    <UButton :label="t(action.label)" :icon="action.icon" variant="soft" class="justify-self-end"
                        @click="action.open" />
                </UPageCard>
            </div>
        </UPageCard>

        <!-- Danger zone -->
        <UPageCard :title="t('reset.action')" :description="t('reset.description')" icon="i-mdi-alert-outline"
            orientation="horizontal" variant="subtle" highlight highlight-color="error"
            :ui="{ leadingIcon: 'text-error', title: 'text-error' }">
            <template #header>
                <span class="text-xs font-extrabold tracking-wider text-error uppercase">{{ t('dangerZone') }}</span>
            </template>
            <UButton :label="t('reset.action')" icon="i-mdi-delete-outline" color="error" class="justify-self-end"
                @click="resetDialog = true" />
        </UPageCard>

        <UCollapsible v-model:open="advancedOpen" class="flex flex-col gap-3">
            <UButton :label="t('advanced')" icon="i-mdi-cog-outline" color="neutral" variant="ghost"
                trailing-icon="i-mdi-chevron-down" class="self-start"
                :ui="{ trailingIcon: ['transition-transform', advancedOpen && 'rotate-180'] }" />

            <template #content>
                <UPageCard :title="t('clean.action')" :description="t('clean.description')" icon="i-mdi-broom"
                    orientation="horizontal" variant="subtle" highlight highlight-color="warning"
                    :ui="{ leadingIcon: 'text-warning', title: 'text-warning' }">
                    <UButton :label="t('clean.action')" icon="i-mdi-broom" color="warning" variant="soft"
                        class="justify-self-end" @click="cleanDialog = true" />
                </UPageCard>
            </template>
        </UCollapsible>
    </section>
</template>

<script setup lang="ts">
const { t } = useI18n()
const localePath = useLocalePath()
const importDialog = ref(false)
const exportDialog = ref(false)
const resetDialog = ref(false)
const cleanDialog = ref(false)
const advancedOpen = ref(false)

const transferActions = [
    {
        key: 'import',
        icon: 'i-mdi-database-import-outline',
        title: 'import.title',
        subtitle: 'import.subtitle',
        label: 'import.action',
        open: () => { importDialog.value = true },
    },
    {
        key: 'export',
        icon: 'i-mdi-database-export-outline',
        title: 'export.title',
        subtitle: 'export.subtitle',
        label: 'export.action',
        open: () => { exportDialog.value = true },
    },
] as const
</script>

<i18n src="./DataSection.i18n.json"></i18n>
