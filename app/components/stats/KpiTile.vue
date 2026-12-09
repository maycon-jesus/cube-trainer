<template>
  <UCard class="h-full" :ui="{ body: 'flex h-full flex-col gap-3 p-4 sm:p-4' }">
    <div class="flex items-center justify-between gap-2">
      <span class="text-xs font-medium text-muted">{{ label }}</span>
      <span class="inline-flex size-8 shrink-0 items-center justify-center rounded-lg" :class="colorClass">
        <UIcon :name="icon" class="size-4.5" />
      </span>
    </div>
    <div class="truncate font-mono text-2xl font-bold tabular-nums text-highlighted sm:text-[1.65rem]">{{ value }}</div>
    <div v-if="hint" class="mt-auto truncate text-xs text-muted" :title="hint">{{ hint }}</div>
  </UCard>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
  icon: string
  value: string | number
  label: string
  hint?: string
  color?: 'primary' | 'secondary' | 'success' | 'warning' | 'info' | 'error'
}>(), {
  hint: undefined,
  color: 'primary',
})

const colorClass = computed(() => ({
  primary: 'bg-primary/15 text-primary',
  secondary: 'bg-secondary/15 text-secondary',
  success: 'bg-success/15 text-success',
  warning: 'bg-warning/15 text-warning',
  info: 'bg-info/15 text-info',
  error: 'bg-error/15 text-error',
}[props.color]))
</script>
