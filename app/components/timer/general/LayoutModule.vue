<template>
  <!-- Single root so toggling edit mode never remounts the module (timer, 3D preview...). -->
  <div class="relative transition" :class="editing
    ? ['rounded-xl ring-1 ring-dashed', dragging ? 'opacity-40 ring-primary' : 'ring-accented', { 'opacity-60': hidden }]
    : undefined" :draggable="editing && draggable" @dragstart="onDragStart" @dragend="emits('dragend')">
    <template v-if="editing">
      <div v-if="dropIndicator" class="pointer-events-none absolute inset-x-0 z-10 h-1 rounded-full bg-primary"
        :class="dropIndicator === 'before' ? '-top-2.5' : '-bottom-2.5'" />

      <div class="flex items-center gap-1 rounded-t-xl bg-elevated px-2 py-1.5" :class="{ 'rounded-b-xl': hidden }">
        <UIcon v-if="draggable" name="i-mdi-drag" class="size-5 shrink-0 cursor-grab text-muted" />
        <UIcon :name="icon" class="size-4 shrink-0 text-muted" />
        <span class="min-w-0 flex-1 truncate text-sm font-medium text-highlighted">{{ label }}</span>
        <UBadge v-if="hidden" :label="t('hidden')" color="neutral" variant="subtle" size="sm" />

        <slot name="options" />
        <UTooltip :text="t('moveUp')">
          <UButton icon="i-mdi-chevron-up" color="neutral" variant="ghost" size="xs" :aria-label="t('moveUp')"
            :disabled="!canMoveUp" @click="emits('move', -1)" />
        </UTooltip>
        <UTooltip :text="t('moveDown')">
          <UButton icon="i-mdi-chevron-down" color="neutral" variant="ghost" size="xs" :aria-label="t('moveDown')"
            :disabled="!canMoveDown" @click="emits('move', 1)" />
        </UTooltip>
        <UTooltip :text="t('switchColumn')">
          <UButton icon="i-mdi-swap-horizontal" color="neutral" variant="ghost" size="xs"
            class="hidden lg:inline-flex" :aria-label="t('switchColumn')" @click="emits('switch-column')" />
        </UTooltip>
        <UTooltip v-if="hideable" :text="hidden ? t('show') : t('hide')">
          <UButton :icon="hidden ? 'i-mdi-eye-off-outline' : 'i-mdi-eye-outline'" color="neutral" variant="ghost"
            size="xs" :aria-label="hidden ? t('show') : t('hide')" :aria-pressed="!hidden"
            @click="emits('toggle-hidden')" />
        </UTooltip>
      </div>
    </template>

    <!-- While arranging, the module stays visible but frozen so clicks/keys don't reach it. -->
    <div v-if="!hidden" :inert="editing || undefined" :class="{ 'pointer-events-none select-none': editing }">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  editing: boolean
  label: string
  icon: string
  hidden: boolean
  hideable: boolean
  canMoveUp: boolean
  canMoveDown: boolean
  draggable: boolean
  dragging: boolean
  dropIndicator: 'before' | 'after' | null
}>()

const emits = defineEmits<{
  (e: 'move', offset: -1 | 1): void
  (e: 'switch-column' | 'toggle-hidden' | 'dragstart' | 'dragend'): void
}>()

const { t } = useI18n()

function onDragStart(event: DragEvent) {
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    // Firefox only starts a drag when some data is set.
    event.dataTransfer.setData('text/plain', '')
  }
  emits('dragstart')
}
</script>

<i18n src="./Layout.i18n.json"></i18n>
