<template>
  <UModal v-model:open="model" :title="t('sessions.deleteConfirmTitle')" :dismissible="false"
    :ui="{ footer: 'justify-end' }">
    <template #body>
      <div class="flex flex-col gap-4">
        <p class="text-sm text-muted">
          {{ t(moveSolves ? 'sessions.deleteConfirmTextMove' : 'sessions.deleteConfirmText', { name: target?.name ?? '' }) }}
        </p>
        <USwitch v-model="moveSolves" :label="t('sessions.moveSolves')" />
        <UCollapsible :open="moveSolves">
          <template #content>
            <SessionSelector v-model="sessionSelected" :excluded-ids="target && target.id ? [target.id] : []" />
          </template>
        </UCollapsible>
      </div>
    </template>
    <template #footer>
      <UButton :label="t('sessions.cancel')" color="neutral" variant="ghost" :disabled="deleting" @click="model = false" />
      <UButton :label="t('sessions.delete')" color="error" icon="i-mdi-delete-outline" :loading="deleting"
        @click="confirmDelete" />
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { useSessionsStore, type Session } from '~/stores/db/sessions';

const props = defineProps<{
  target: Session | null
}>()

const model = defineModel<boolean>()

const emits = defineEmits<{
  (e: 'updated'): void
}>()

const { t } = useI18n()
const sessionStore = useSessionsStore()

const deleting = ref(false)
const moveSolves = ref(false)
const sessionSelected = ref<string | undefined>(undefined)

const moveSolvesToSessionId = computed(() => moveSolves.value ? sessionSelected.value : null)

async function confirmDelete() {
  const target = props.target
  if (!target || target.id === undefined) return
  deleting.value = true
  await sessionStore.remove(target.id, moveSolvesToSessionId.value)
  deleting.value = false
  model.value = false
  emits('updated')
}
</script>
