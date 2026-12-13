<template>
    <div class="flex h-20 flex-col gap-2 overflow-hidden rounded-lg p-2 ring ring-default"
        :style="{ background: colors.background }">
        <div class="flex h-4.5 items-center rounded-sm px-1.5" :style="{ background: colors.surface }">
            <span class="size-2 rounded-full" :style="{ background: colors.primary }" />
        </div>
        <div class="flex flex-col gap-1.5">
            <span class="h-1.5 w-[70%] rounded-sm" :style="{ background: colors.surface }" />
            <span class="h-1.5 w-[45%] rounded-sm" :style="{ background: colors.surface }" />
            <span class="h-1.5 w-[30%] rounded-sm" :style="{ background: colors.primary }" />
        </div>
    </div>
</template>

<script setup lang="ts">
defineProps<{
    /** Theme colors to preview; expects `background`, `surface` and `primary`. */
    colors: { background: string, surface: string, primary: string }
}>()
</script>
