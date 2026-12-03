<template>
    <UCard class="group h-full transition"
        :class="props.disabled ? 'cursor-default opacity-55' : 'cursor-pointer hover:-translate-y-0.5 hover:shadow-lg hover:ring-primary/50'"
        :ui="{ root: 'flex flex-col overflow-hidden rounded-xl', header: 'relative flex aspect-square items-center justify-center overflow-hidden bg-elevated/50 p-0 sm:p-0', body: 'flex flex-1 flex-col gap-2 p-4 sm:p-4' }">
        <template #header>
            <UBadge v-if="props.badge" :label="props.badge" :icon="props.badgeIcon ?? 'i-mdi-cube-outline'"
                color="neutral" variant="outline" size="sm" class="absolute top-2.5 right-2.5 z-10 rounded-full backdrop-blur" />
            <NuxtImg v-if="props.imageUrl" :src="props.imageUrl" :alt="props.title" height="300" width="300"
                class="block aspect-square h-auto w-full transition-transform duration-300 group-hover:scale-105" />
            <IconPuzzle v-else :puzzle-id="props.puzzleId" class="size-2/5 text-muted" />
        </template>

        <div class="flex items-center justify-between gap-3">
            <div class="truncate font-bold text-highlighted">{{ props.title }}</div>
            <span class="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-elevated text-muted transition"
                :class="{ 'group-hover:translate-x-0.5 group-hover:bg-primary group-hover:text-inverted': !props.disabled }">
                <UIcon :name="props.disabled ? 'i-mdi-lock-outline' : 'i-mdi-arrow-right'" class="size-5" />
            </span>
        </div>

        <p v-if="props.meta" class="text-sm text-muted">{{ props.meta }}</p>
    </UCard>
</template>

<script setup lang="ts">
const props = defineProps<{
    puzzleId: string,
    title: string,
    imageUrl?: string,
    meta?: string,
    badge?: string,
    badgeIcon?: string,
    disabled?: boolean,
}>()
</script>
