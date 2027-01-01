import { CollectionPage } from '~~/lib/jsonld/collectionPage'
import { toUseHeadGraph } from '~~/lib/jsonld/graph'
import { IdReference } from '~~/lib/jsonld/id'
import { ItemList } from '~~/lib/jsonld/itemList'
import { ListItem } from '~~/lib/jsonld/listItem'

type JsonldPatternsItem = {
  name: string
  description: string
  url: string
  imageUrl?: string
}

type JsonldPatternsOptions = {
  /** The page's own `t`: the texts live in the page's .i18n.json. */
  t: (key: string) => string
  items: MaybeRefOrGetter<JsonldPatternsItem[]>
}

/** JSON-LD of the pattern catalog: one list item per puzzle. */
export function useJsonldPatterns({ t, items }: JsonldPatternsOptions) {
  const getDomain = useGetDomain()
  const getAbsoluteUrl = useGetAbsoluteUrl()
  const language = useGetCurrentLocale()

  // A getter, so puzzles that load after setup still reach the head.
  useHead(() => {
    const path = '/patterns'
    const list = toValue(items)

    const itemList = new ItemList()
      .numberOfItems(list.length)
      .itemListElement(list.map((item, index) => new ListItem()
        .name(item.name)
        .description(item.description)
        .url(getDomain(item.url))
        .image(getAbsoluteUrl(item.imageUrl))
        .position(index + 1)))

    const page = new CollectionPage()
      .id(getDomain(path, '#collection'))
      .url(getDomain(path))
      .name(t('seo.patterns.title'))
      .description(t('seo.patterns.description'))
      .inLanguage(language)
      .isPartOf(new IdReference(getDomain('/', '#website')))
      .mainEntity(itemList)

    return toUseHeadGraph([page])
  })
}
