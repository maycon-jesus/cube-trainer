<template>
  <UCard class="h-full" :class="{ 'bg-linear-to-bl from-primary/10 to-transparent to-60%': glow }"
    :ui="{ root: 'flex flex-col', header: 'flex flex-wrap items-start justify-between gap-x-3 gap-y-2 px-4 py-3 sm:px-5 border-none', body: 'flex-1 px-4 pt-0 pb-4 sm:px-5 sm:pt-0 sm:pb-5' }">
    <template #header>
      <div class="flex min-w-0 items-center gap-2.5">
        <UIcon v-if="icon" :name="icon" class="size-5 shrink-0 text-primary" />
        <div class="min-w-0">
          <h3 class="text-sm font-semibold text-highlighted">{{ title }}</h3>
          <p v-if="description" class="text-xs text-muted">{{ description }}</p>
        </div>
      </div>
      <slot name="actions" />
    </template>
    <slot />
  </UCard>
</template>

<script setup lang="ts">
defineProps<{
  title: string
  description?: string
  icon?: string
  glow?: boolean
}>()
</script>
