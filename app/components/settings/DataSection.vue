<template>
    <section>
        <SettingsDialogImport v-model="importDialog" />
        <SettingsDialogExport v-model="exportDialog" />
        <SettingsDialogResetData v-model="resetDialog" />

        <ExpressiveUiSectionHeader :title="t('title')" :subtitle="t('subtitle')" icon="mdi-database-outline"
            shape="cookie6" color="secondary" />

        <ExpressiveUiList :radius="40">
            <!-- Featured: device sync -->
            <ExpressiveUiListItem to="/settings/data/sync" variant="primary" featured icon="mdi-sync"
                shape="cookie12" :title="t('sync.title')" :subtitle="t('sync.subtitle')" />

            <ExpressiveUiListItem v-for="action in transferActions" :key="action.key" :icon="action.icon"
                :shape="action.shape" :title="t(action.title)" :subtitle="t(action.subtitle)">
                <template #append>
                    <v-btn class="m3-btn" color="primary" variant="tonal" :prepend-icon="action.icon"
                        @click="action.open">
                        {{ t(action.label) }}
                    </v-btn>
                </template>
            </ExpressiveUiListItem>
        </ExpressiveUiList>

        <!-- Danger zone -->
        <div class="danger-label">{{ t('dangerZone') }}</div>
        <ExpressiveUiList>
            <ExpressiveUiListItem variant="error" icon="mdi-alert-outline" shape="flower" :title="t('reset.action')"
                :subtitle="t('reset.description')">
                <template #append>
                    <v-btn class="m3-btn" color="error" variant="flat" prepend-icon="mdi-delete-outline"
                        @click="resetDialog = true">
                        {{ t('reset.action') }}
                    </v-btn>
                </template>
            </ExpressiveUiListItem>
        </ExpressiveUiList>
    </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'

const { t } = useI18n()
const importDialog = ref(false)
const exportDialog = ref(false)
const resetDialog = ref(false)

const transferActions = [
    {
        key: 'import',
        icon: 'mdi-database-import-outline',
        shape: 'cookie4',
        title: 'import.title',
        subtitle: 'import.subtitle',
        label: 'import.action',
        open: () => { importDialog.value = true },
    },
    {
        key: 'export',
        icon: 'mdi-database-export-outline',
        shape: 'cookie9',
        title: 'export.title',
        subtitle: 'export.subtitle',
        label: 'export.action',
        open: () => { exportDialog.value = true },
    },
] as const
</script>

<style scoped>
.danger-label {
    margin: 28px 0 8px;
    padding-inline: 20px;
    font-size: 0.75rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: rgb(var(--v-theme-error));
}
</style>

<i18n src="./DataSection.i18n.json"></i18n>
