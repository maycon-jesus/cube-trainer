<template>
  <UCard class="h-full" :ui="{ body: 'p-4 sm:p-4' }">
    <div class="mb-4 inline-flex size-11 items-center justify-center rounded-xl" :class="colorClass">
      <UIcon :name="icon" class="size-5" />
    </div>
    <div class="font-mono text-3xl font-bold tabular-nums text-highlighted">{{ value }}</div>
    <div class="mt-0.5 text-xs font-semibold tracking-widest text-muted uppercase">{{ label }}</div>
  </UCard>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{
  icon: string
  value: string | number
  label: string
  color?: 'primary' | 'secondary' | 'success' | 'warning'
}>(), {
  color: 'primary',
})

const colorClass = computed(() => ({
  primary: 'bg-primary/15 text-primary',
  secondary: 'bg-secondary/15 text-secondary',
  success: 'bg-success/15 text-success',
  warning: 'bg-warning/15 text-warning',
}[props.color]))
</script>
