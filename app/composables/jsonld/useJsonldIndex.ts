import { toUseHeadGraph } from '~~/lib/jsonld/graph'
import { IdReference } from '~~/lib/jsonld/id'
import { Offer } from '~~/lib/jsonld/offer'
import { Person } from '~~/lib/jsonld/person'
import { WebApplication } from '~~/lib/jsonld/webApplication'
import { WebSite } from '~~/lib/jsonld/webSite'

/** Keys under `jsonld.features` in the page's .i18n.json. */
const FEATURES = [
  'scrambles',
  'timer',
  'history',
  'stats',
  'training',
  'patterns',
  'backup',
  'noAccount',
] as const

type JsonldIndexOptions = {
  /** The page's own `t`: the texts live in the page's .i18n.json. */
  t: (key: string) => string
}

/** JSON-LD of the home page: the site, the app and their owner. */
export function useJsonldIndex({ t }: JsonldIndexOptions) {
  const getDomain = useGetDomain()
  const getAbsoluteUrl = useGetAbsoluteUrl()
  const language = useGetCurrentLocale()
  const { public: { version } } = useRuntimeConfig()

  useHead(() => {
    const owner = new Person()
      .id(getDomain('/', '#owner'))
      .name('Maycon Jesus')
      .url('https://github.com/maycon-jesus')

    const webApp = new WebApplication()
      .id(getDomain('/', '#webapp'))
      .url(getDomain('/'))
      .name('Cube Trainer')
      .description(t('seo.index.description'))
      .applicationCategory('UtilitiesApplication')
      .operatingSystem('Any')
      .browserRequirements('Requires JavaScript')
      .softwareVersion(version)
      .image(getAbsoluteUrl('/og.png'))
      .inLanguage(language)
      .isAccessibleForFree(true)
      .featureList(FEATURES.map((feature) => t(`jsonld.features.${feature}`)))
      .creator(new IdReference(getDomain('/', '#owner')))
      .offers(new Offer().price('0').priceCurrency('USD'))

    const website = new WebSite()
      .url(getDomain('/'))
      .id(getDomain('/', '#website'))
      .name('Cube Trainer')
      .description(t('seo.index.description'))
      .owner(new IdReference(getDomain('/', '#owner')))
      .inLanguage(language)
      .mainEntity(new IdReference(getDomain('/', '#webapp')))

    return toUseHeadGraph([website, webApp, owner])
  })
}
