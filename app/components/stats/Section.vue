<template>
  <UCard class="h-full" :class="{ 'bg-linear-to-bl from-primary/10 to-transparent to-60%': glow }"
    :ui="{ header: 'flex items-center justify-between gap-2 px-4 py-3 sm:px-4 border-none', body: 'px-4 pt-0 pb-4 sm:px-4 sm:pt-0' }">
    <template #header>
      <h3 class="text-xs font-semibold tracking-widest text-muted uppercase">{{ title }}</h3>
      <slot name="actions" />
    </template>
    <slot />
  </UCard>
</template>

<script setup lang="ts">
defineProps<{
  title: string
  glow?: boolean
}>()
</script>
