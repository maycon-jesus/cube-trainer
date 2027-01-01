<template>
  <Transition enter-active-class="transition duration-200" leave-active-class="transition duration-150"
    enter-from-class="translate-y-4 opacity-0" leave-to-class="translate-y-4 opacity-0">
    <div v-if="count > 0" class="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4">
      <UCard class="pointer-events-auto w-full max-w-2xl shadow-xl"
        :ui="{ body: 'flex flex-wrap items-center gap-3 px-4 py-3 sm:px-4 sm:py-3' }">
        <UTooltip :text="t('training.selection.clear')">
          <UButton icon="i-mdi-close" color="neutral" variant="ghost" :aria-label="t('training.selection.clear')"
            @click="emit('clear')" />
        </UTooltip>

        <span class="flex-1 font-medium">{{ t('training.selection.count', count) }}</span>

        <UButton :label="t('training.selection.createPlaylist')" icon="i-mdi-playlist-plus" variant="soft"
          @click="emit('create-playlist')" />
        <UButton :label="t('training.selection.trainSelected')" icon="i-mdi-play"
          @click="emit('train')" />
      </UCard>
    </div>
  </Transition>
</template>

<script setup lang="ts">
const { t } = useI18n()

defineProps<{
  count: number
}>()

const emit = defineEmits<{
  (e: 'train' | 'clear' | 'create-playlist'): void
}>()
</script>

<i18n src="./SelectionToolbar.i18n.json"></i18n>
