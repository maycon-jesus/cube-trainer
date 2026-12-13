<script lang="ts" setup>
import { CollectionPage } from '~~/lib/jsonld/collectionPage';
import { toUseHeadGraph } from '~~/lib/jsonld/graph';
import { IdReference } from '~~/lib/jsonld/id';
import { ItemList } from '~~/lib/jsonld/itemList';
import { HowTo, HowToStep } from '~~/lib/jsonld/howTo';
import { ListItem } from '~~/lib/jsonld/listItem';
import { puzzlesDefinition } from '~~/lib/puzzle/puzzlesDefinition';

const props = defineProps<{
    puzzleId: string
    patterns: Pattern[]
}>()

const getDomain = useGetDomain()
const getAbsoluteUrl = useGetAbsoluteUrl()
const { t } = useI18n()

const data = computed(() => {
    const path = `/patterns/${props.puzzleId}`
    const page = new CollectionPage()
        .id(getDomain(path, '#collection'))
        .url(getDomain(path))
        .name(t(`seo.patterns.puzzles.${props.puzzleId}.title`))
        .description(t(`seo.patterns.puzzles.${props.puzzleId}.description`))
        .inLanguage(useGetCurrentLocale())
        .isPartOf(new IdReference(getDomain('/patterns', '#collection')))

    const itemList = new ItemList()
        .numberOfItems(props.patterns.length)
        .itemListElement(props.patterns.map((pattern, index) => {
            const reverse = puzzlesDefinition[pattern.puzzleId]?.invertScramble?.(pattern.algorithm)
            const steps = [
                new HowToStep()
                    .position(1)
                    .name(`${t('patterns.algorithm')}: ${t('patterns.fromSolved')}`)
                    .text(pattern.algorithm),
            ]
            if (reverse) {
                steps.push(new HowToStep()
                    .position(2)
                    .name(`${t('patterns.reverse')}: ${t('patterns.backToSolved')}`)
                    .text(reverse))
            }

            return new ListItem()
                .position(index + 1)
                .item(new HowTo()
                    .name(pattern.name)
                    .description(pattern.description)
                    .image(getAbsoluteUrl(pattern.imageUrl))
                    .inLanguage(useGetCurrentLocale())
                    .step(steps))
        }))

    page.mainEntity(itemList)
    return [page]
})

useHead(toUseHeadGraph(data.value))
</script>