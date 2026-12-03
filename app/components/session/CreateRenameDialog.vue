<template>
  <UModal v-model:open="model" :title="formMode === 'create' ? t('sessions.new') : t('sessions.rename')"
    :ui="{ footer: 'justify-end' }">
    <template #body>
      <form @submit.prevent="submitForm">
        <UFormField :label="t('sessions.nameLabel')">
          <UInput v-model="formName" autofocus class="w-full"
            :icon="formMode === 'create' ? 'i-mdi-plus-circle-outline' : 'i-mdi-pencil-outline'" />
        </UFormField>
      </form>
    </template>
    <template #footer>
      <UButton :label="t('sessions.cancel')" color="neutral" variant="ghost" :disabled="saving" @click="model = false" />
      <UButton :label="formMode === 'create' ? t('sessions.create') : t('sessions.save')" :loading="saving"
        :disabled="!formName.trim()" @click="submitForm" />
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { useConfigStore } from '~/stores/db/config';
import { useSessionsStore, type Session } from '~/stores/db/sessions';

const model = defineModel<boolean>()

const props = defineProps<{
  formMode: 'create' | 'rename'
  session?: Session | null
}>()
const emits = defineEmits<{
  (e: 'updated'): void
}>()

const { t } = useI18n()
const sessionStore = useSessionsStore()
const configStore = useConfigStore()

const formName = ref(props.session?.name ?? '')
const saving = ref(false)

function reloadFormName() {
  formName.value = props.session?.name ?? ''
}

async function submitForm() {
  if (!formName.value.trim()) return
  saving.value = true
  if (props.formMode === 'create') {
    const id = await sessionStore.add(formName.value)
    configStore.sessionId = id
  } else if (props.formMode === 'rename' && props.session) {
    await sessionStore.update({ ...props.session, name: formName.value })
  }
  reloadFormName()
  saving.value = false
  model.value = false
  emits('updated')
}

watch(() => props.session, () => {
  reloadFormName()
})
</script>
