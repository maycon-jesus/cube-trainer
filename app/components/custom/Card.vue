<template>
    <UCard :ui="{ body: 'sm:p-5', header: 'sm:px-5 sm:py-4', footer: 'sm:px-5 flex justify-end gap-2' }">
        <template v-if="props.title" #header>
            <div class="flex items-center justify-between gap-2">
                <div class="min-w-0">
                    <div class="flex items-center gap-2 font-bold text-highlighted">
                        <UIcon v-if="props.icon" :name="props.icon" class="size-5 shrink-0"
                            :class="{ 'text-primary': props.iconColor === 'primary', 'text-error': props.iconColor === 'error' }" />
                        <span class="truncate">{{ props.title }}</span>
                    </div>
                    <p v-if="props.subtitle" class="text-sm text-muted">{{ props.subtitle }}</p>
                </div>
                <slot name="title-append" />
            </div>
        </template>

        <slot />

        <template v-if="$slots.actions" #footer>
            <slot name="actions" />
        </template>
    </UCard>
</template>

<script setup lang="ts">
const props = defineProps<{
    title?: string
    subtitle?: string
    icon?: string
    iconColor?: 'primary' | 'error'
}>()
</script>
