<template>
    <UModal v-model:open="model" :title="t('title')" :description="t('subtitle')" :dismissible="!isExporting"
        :close="!isExporting" :ui="{ footer: 'justify-end' }">
        <template #body>
            <UFormField v-if="isNaming" :label="t('filename.label')" :error="!filename.trim() && t('filename.required')">
                <UInput v-model="filename" class="w-full" :ui="{ trailing: 'pointer-events-none' }">
                    <template #trailing>
                        <span class="text-xs text-muted">.txt</span>
                    </template>
                </UInput>
            </UFormField>

            <div v-else-if="isExporting" class="flex flex-col gap-2 text-center">
                <UProgress :model-value="totalCount ? exportedCount : null" :max="totalCount || undefined" />
                <span class="text-xs text-muted">{{ t('progress', { count: exportedCount, total: totalCount }) }}</span>
            </div>

            <UAlert v-else-if="isFinished" color="success" variant="subtle" icon="i-mdi-check-circle-outline"
                :title="t('success', { count: exportedCount })" />

            <UAlert v-else-if="isError" color="error" variant="subtle" icon="i-mdi-alert-outline" :title="t('error')" />
        </template>

        <template #footer>
            <UButton :label="isFinished || isError ? t('close') : t('cancel')" color="neutral" variant="ghost"
                :disabled="isExporting" @click="model = false" />
            <UButton v-if="!isFinished" :label="isError ? t('retry') : t('action')" icon="i-mdi-database-export-outline"
                :loading="isExporting" :disabled="!filename.trim()" @click="nextStep" />
        </template>
    </UModal>
</template>

<script setup lang="ts">
const { t } = useI18n()

const model = defineModel<boolean>('modelValue', {
    default: false,
})

enum steps {
    naming,
    exporting,
    finished,
    error
}

const filename = ref('cube-trainer-export')
const exportStep = ref(steps.naming)
const exportedCount = ref(0)
const totalCount = ref(0)
const migration = useMigrationStore()

const isNaming = computed(() => exportStep.value === steps.naming)
const isExporting = computed(() => exportStep.value === steps.exporting)
const isFinished = computed(() => exportStep.value === steps.finished)
const isError = computed(() => exportStep.value === steps.error)

async function nextStep() {
    if ((isNaming.value || isError.value) && filename.value.trim()) {
        exportStep.value = steps.exporting
        exportedCount.value = 0
        totalCount.value = 0
        try {
            const written = await migration.exportAll(filename.value.trim(), {
                onProgress: (exported, total) => { exportedCount.value = exported; totalCount.value = total },
            })
            // `false` = user dismissed the browser's save dialog; go back to naming.
            exportStep.value = written ? steps.finished : steps.naming
        } catch (err) {
            console.error(err)
            exportStep.value = steps.error
        }
    }
}

function reset() {
    exportStep.value = steps.naming
    exportedCount.value = 0
    totalCount.value = 0
    filename.value = 'cube-trainer-export'
}

watch(model, (newValue) => {
    if (!newValue) {
        reset()
    }
})
</script>

<i18n src="./DialogExport.i18n.json"></i18n>
