import { addTemplate, createResolver, defineNuxtModule } from '@nuxt/kit'
import { themeInitScript, themesCss } from '../config/themes'

/** Theme CSS at build time + head script that restores the stored theme before paint. */
export default defineNuxtModule({
    meta: { name: 'app-themes' },
    setup(_, nuxt) {
        const { resolve } = createResolver(import.meta.url)

        const css = addTemplate({
            filename: 'app-themes.css',
            getContents: () => themesCss(),
            write: true,
        })
        nuxt.options.css.push(css.dst)

        nuxt.options.app.head.script ||= []
        nuxt.options.app.head.script.push({
            key: 'app-theme-init',
            innerHTML: themeInitScript(),
            tagPriority: 'critical',
        })

        // Config is read once at startup.
        nuxt.options.watch.push(resolve('../config/themes.ts'), resolve('../config/color.ts'))
    },
})
