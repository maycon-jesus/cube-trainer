<template>
    <div class="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-3.5 sm:grid-cols-[repeat(auto-fill,minmax(240px,1fr))] sm:gap-5">
        <template v-for="value in props.items" :key="value.value">
            <NuxtLink v-if="!value.disabled && value.path" :to="value.path" class="block">
                <TrainingPuzzleSelectorCard :title="value.title" :puzzle-id="value.puzzleId" :image-url="value.imageUrl"
                    :meta="value.meta" :badge="value.badge" :badge-icon="value.badgeIcon"
                    @click="$emit('select', value.value)" />
            </NuxtLink>
            <TrainingPuzzleSelectorCard v-else :title="value.title" :image-url="value.imageUrl"
                :puzzle-id="value.puzzleId" :meta="value.meta" :badge="value.badge" :badge-icon="value.badgeIcon"
                disabled />
        </template>
    </div>
</template>

<script setup lang="ts">
type Puzzle = {
    title: string,
    puzzleId: string,
    value: string,
    imageUrl?: string,
    path?: string,
    meta?: string,
    badge?: string,
    badgeIcon?: string,
    disabled?: boolean,
}
const props = defineProps<{
    items: Puzzle[]
}>()
defineEmits<{
    (e: 'select', value: string): void
}>()
</script>
