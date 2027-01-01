<template>
    <UFormField :label="t('puzzle.label')">
        <USelectMenu v-model="model" :items="groups" value-key="value" class="w-full">
            <template #leading>
                <IconPuzzle v-if="model" :puzzle-id="model" class="size-5 shrink-0 text-dimmed" />
            </template>
            <template #item-leading="{ item }">
                <IconPuzzle
                    v-if="'value' in item"
                    :puzzle-id="item.value"
                    class="size-5 shrink-0 text-dimmed group-data-highlighted:not-group-data-disabled:text-default transition-colors"
                />
            </template>
        </USelectMenu>
    </UFormField>
</template>

<script setup lang="ts">
const props = defineProps<{
    showAllOption?: boolean
}>()

const model = defineModel<string>()

const { t } = useI18n({ useScope: 'local' })

const { data: puzzles } = await useApiGetPuzzles().useAsyncData()

type Item = {
    value: string
    label: string
}

type LabelItem = {
    type: 'label'
    label: string
}

const groups = computed<(Item | LabelItem)[][]>(() => {
    const toItems = (isWcaOfficial: boolean): Item[] => (puzzles.value ?? [])
        .filter((puzzle) => puzzle.isWcaOfficial === isWcaOfficial)
        .map((puzzle) => ({ value: puzzle.id, label: puzzle.name }))

    const result: (Item | LabelItem)[][] = [
        [{ type: 'label', label: t('puzzle.official') }, ...toItems(true)],
        [{ type: 'label', label: t('puzzle.unofficial') }, ...toItems(false)],
    ]
    if (props.showAllOption) {
        result.unshift([{ label: t('puzzle.all'), value: ALL_PUZZLES }])
    }
    return result
})
</script>

<i18n src="./PuzzleSelector.i18n.json"></i18n>
