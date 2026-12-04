<template>
  <UModal v-model:open="model" :title="t('confirmTitle')" :dismissible="!isCleaning" :close="!isCleaning"
    :ui="{ footer: 'justify-end' }">
    <template #body>
      <div v-if="isConfirming" class="flex flex-col gap-4">
        <p class="text-sm text-muted">{{ t('confirmText') }}</p>
        <UAlert color="warning" variant="subtle" icon="i-mdi-alert-outline" :title="t('warningTitle')"
          :description="t('warningText')" />
        <UCheckbox v-model="acknowledged" :label="t('acknowledge')" />
      </div>

      <UProgress v-else-if="isCleaning" />

      <template v-else-if="isFinished">
        <UAlert v-if="!errorMessage" color="success" variant="subtle" icon="i-mdi-check-circle-outline"
          :title="t('success', { count: removed })" />
        <UAlert v-else color="error" variant="subtle" icon="i-mdi-alert-outline" :title="errorMessage" />
      </template>
    </template>

    <template #footer>
      <UButton :label="isFinished ? t('close') : t('cancel')" color="neutral" variant="ghost" :disabled="isCleaning"
        @click="model = false" />
      <UButton v-if="!isFinished" :label="t('confirm')" color="error" icon="i-mdi-broom" :loading="isCleaning"
        :disabled="!acknowledged" @click="confirmClean" />
    </template>
  </UModal>
</template>

<script setup lang="ts">
const { t } = useI18n()
const migration = useMigrationStore()

const model = defineModel<boolean>({ default: false })

enum steps {
  confirming,
  cleaning,
  finished,
}

const step = ref(steps.confirming)
const acknowledged = ref(false)
const removed = ref(0)
const errorMessage = ref<string | undefined>(undefined)

const isConfirming = computed(() => step.value === steps.confirming)
const isCleaning = computed(() => step.value === steps.cleaning)
const isFinished = computed(() => step.value === steps.finished)

async function confirmClean() {
  if (!acknowledged.value) return
  step.value = steps.cleaning
  try {
    removed.value = await migration.cleanJournals()
    errorMessage.value = undefined
  } catch (err) {
    console.error(err)
    errorMessage.value = t('error')
  } finally {
    step.value = steps.finished
  }
}

watch(model, (open) => {
  if (open) return
  step.value = steps.confirming
  acknowledged.value = false
  removed.value = 0
  errorMessage.value = undefined
})
</script>

<i18n src="./DialogCleanDatabase.i18n.json"></i18n>
