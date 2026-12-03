<template>
  <UCard class="transition hover:-translate-y-0.5 hover:shadow-lg"
    :class="props.selected ? 'bg-primary/5 ring-primary' : 'hover:ring-primary/50'"
    :ui="{ root: 'flex flex-col', header: 'relative flex justify-center bg-elevated/50 p-4 sm:p-4', body: 'flex flex-1 flex-col gap-3 p-4 sm:p-4' }">
    <template #header>
      <NuxtImg :src="props.src" :alt="props.alt" width="220" height="220" loading="lazy"
        class="aspect-square h-auto w-full max-w-[220px] rounded-lg" />
      <slot name="image-overlay" />
    </template>

    <slot />
  </UCard>
</template>

<script setup lang="ts">
const props = defineProps<{
  src: string
  alt: string
  selected?: boolean
}>()
</script>
