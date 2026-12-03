<template>
    <UModal v-model:open="model" :title="t('title')" :description="t('subtitle')" :dismissible="!isImporting"
        :close="!isImporting" :ui="{ footer: 'justify-end' }">
        <template #body>
            <UFileUpload v-if="isSelectingFile" v-model="importFile" :label="t('action')" icon="i-mdi-file-upload-outline"
                accept=".txt,text/plain,application/json,.json" :multiple="false" class="min-h-36 w-full" />

            <div v-else-if="isImporting" class="flex flex-col gap-2 text-center">
                <UProgress :model-value="totalCount ? importedCount : null" :max="totalCount || undefined" />
                <span class="text-xs text-muted">{{ t('progress', { count: importedCount, total: totalCount }) }}</span>
            </div>

            <template v-else-if="isFinished">
                <UAlert v-if="!importErrorMessage" color="success" variant="subtle" icon="i-mdi-check-circle-outline"
                    :title="t('success', { count: importedCount })" />
                <UAlert v-else color="error" variant="subtle" icon="i-mdi-alert-outline" :title="importErrorMessage" />
            </template>
        </template>

        <template #footer>
            <UButton :label="isFinished ? t('close') : t('cancel')" color="neutral" variant="ghost"
                :disabled="isImporting" @click="model = false" />
            <UButton v-if="!isFinished" :label="t('action')" icon="i-mdi-database-import-outline" :loading="isImporting"
                :disabled="!importFile" @click="nextStep" />
        </template>
    </UModal>
</template>

<script setup lang="ts">
import { InvalidBackupFileError } from '~/stores/migration'

const { t } = useI18n()

const model = defineModel<boolean>('modelValue', {
    default: false,
})

enum steps {
    selectFile,
    importing,
    finished
}

const importFile = ref<File | null>(null)
const importStep = ref(steps.selectFile)
const importedCount = ref(0)
const totalCount = ref(0)
const importErrorMessage = ref<string|undefined>(undefined)
const migration = useMigrationStore()

const isSelectingFile = computed(() => importStep.value === steps.selectFile)
const isImporting = computed(() => importStep.value === steps.importing)
const isFinished = computed(() => importStep.value === steps.finished)

async function importData() {
  if (!importFile.value) return
  importedCount.value = 0
  totalCount.value = 0
  try {
    await migration.importAll(importFile.value, {
      onProgress: (imported, total) => { importedCount.value = imported; totalCount.value = total },
    })
  } catch (err) {
    console.error(err)
    importErrorMessage.value = err instanceof InvalidBackupFileError
      ? t('invalidFile')
      : t('error')
  }
}

async function nextStep() {
    if (importStep.value === steps.selectFile) {
        importStep.value = steps.importing
        await importData()
        importStep.value = steps.finished
    }
}

async function reset() {
    importStep.value = steps.selectFile
    importFile.value = null
    importedCount.value = 0
    totalCount.value = 0
    importErrorMessage.value = undefined
}

watch(model, (newValue) => {
    if (!newValue) {
        reset()
    }
})
</script>

<i18n src="./DialogImport.i18n.json"></i18n>
