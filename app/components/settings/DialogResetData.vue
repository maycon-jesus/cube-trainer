<template>
  <UModal v-model:open="model" :title="t('confirmTitle')" :dismissible="!isResetting" :close="!isResetting"
    :ui="{ footer: 'justify-end' }">
    <template #body>
      <p v-if="isConfirming" class="text-sm text-muted">{{ t('confirmText') }}</p>

      <UProgress v-else-if="isResetting" />

      <template v-else-if="isFinished">
        <UAlert v-if="!resetErrorMessage" color="success" variant="subtle" icon="i-mdi-check-circle-outline"
          :title="t('success')" />
        <UAlert v-else color="error" variant="subtle" icon="i-mdi-alert-outline" :title="resetErrorMessage" />
      </template>
    </template>

    <template #footer>
      <UButton :label="isFinished ? t('close') : t('cancel')" color="neutral" variant="ghost" :disabled="isResetting"
        @click="model = false" />
      <UButton v-if="!isFinished" :label="t('confirm')" color="error" icon="i-mdi-delete-outline" :loading="isResetting"
        @click="confirmReset" />
    </template>
  </UModal>
</template>

<script setup lang="ts">
const { t } = useI18n()
const migration = useMigrationStore()

const model = defineModel<boolean>({ default: false })

enum steps {
  confirming,
  resetting,
  finished,
}

const resetStep = ref(steps.confirming)
const resetErrorMessage = ref<string | undefined>(undefined)

const isConfirming = computed(() => resetStep.value === steps.confirming)
const isResetting = computed(() => resetStep.value === steps.resetting)
const isFinished = computed(() => resetStep.value === steps.finished)

async function confirmReset() {
  resetStep.value = steps.resetting
  try {
    await migration.resetAndLoad()
    resetErrorMessage.value = undefined
  } catch (err) {
    console.error(err)
    resetErrorMessage.value = t('error')
  } finally {
    resetStep.value = steps.finished
  }
}

function reset() {
  resetStep.value = steps.confirming
  resetErrorMessage.value = undefined
}

watch(model, (newValue) => {
  if (!newValue) {
    reset()
  }
})
</script>

<i18n src="./DialogResetData.i18n.json"></i18n>
