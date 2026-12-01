<template>
    <UFormField :label="t('puzzle.label')">
        <USelect v-model="model" :items="items" class="w-full">
            <template #leading>
                <IconPuzzle v-if="model" :puzzle-id="model" class="size-5" />
            </template>
            <template #item-leading="{ item }">
                <IconPuzzle :puzzle-id="item.value" class="size-5" />
            </template>
        </USelect>
    </UFormField>
</template>

<script setup lang="ts">
const props = defineProps<{
    showAllOption?: boolean
}>()

const model = defineModel<string>()

const { t } = useI18n()

const { data: puzzles } = await useApiGetPuzzles().useAsyncData()

type Item = {
    value: string
    label: string
}

const items = computed<Item[]>(() => {
    const all: Item[] = puzzles.value?.map((cube) => ({ value: cube.id, label: cube.name })) ?? []
    if (props.showAllOption) {
        all.unshift({ label: t('puzzle.all'), value: ALL_PUZZLES })
    }
    return all
})
</script>
