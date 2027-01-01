import { CollectionPage } from '~~/lib/jsonld/collectionPage'
import { toUseHeadGraph } from '~~/lib/jsonld/graph'
import { HowTo, HowToStep } from '~~/lib/jsonld/howTo'
import { IdReference } from '~~/lib/jsonld/id'
import { ItemList } from '~~/lib/jsonld/itemList'
import { ListItem } from '~~/lib/jsonld/listItem'
import { puzzlesDefinition } from '~~/lib/puzzle/puzzlesDefinition'

type JsonldPuzzlePatternsOptions = {
  /** The page's own `t`: the texts live in the page's .i18n.json. */
  t: (key: string) => string
  puzzleId: string
  patterns: MaybeRefOrGetter<Pattern[]>
}

/** JSON-LD of a puzzle's patterns: one how-to per pattern. */
export function useJsonldPuzzlePatterns({ t, puzzleId, patterns }: JsonldPuzzlePatternsOptions) {
  const getDomain = useGetDomain()
  const getAbsoluteUrl = useGetAbsoluteUrl()
  const language = useGetCurrentLocale()

  function toHowTo(pattern: Pattern) {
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

    return new HowTo()
      .name(pattern.name)
      .description(pattern.description)
      .image(getAbsoluteUrl(pattern.imageUrl))
      .inLanguage(language)
      .step(steps)
  }

  useHead(() => {
    const path = `/patterns/${puzzleId}`
    const list = toValue(patterns)

    const itemList = new ItemList()
      .numberOfItems(list.length)
      .itemListElement(list.map((pattern, index) => new ListItem()
        .position(index + 1)
        .item(toHowTo(pattern))))

    const page = new CollectionPage()
      .id(getDomain(path, '#collection'))
      .url(getDomain(path))
      .name(t(`seo.patterns.puzzles.${puzzleId}.title`))
      .description(t(`seo.patterns.puzzles.${puzzleId}.description`))
      .inLanguage(language)
      .isPartOf(new IdReference(getDomain('/patterns', '#collection')))
      .mainEntity(itemList)

    return toUseHeadGraph([page])
  })
}
