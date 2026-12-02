import pkg from "./package.json";

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2026-11-12',
  devtools: {
    enabled: true,

    timeline: {
      enabled: true,
    },
  },
  devServer: {
    host: 'localhost',
  },
  site: {
    url: 'https://cubetrainer.net',
    name: 'Cube Trainer',
  },
  runtimeConfig: {
    // TURN relay for P2P sync, served by /api/turn. Set via NUXT_TURN_URLS (comma-separated),
    // NUXT_TURN_USERNAME and NUXT_TURN_CREDENTIAL.
    turn: {
      urls: '',
      username: '',
      credential: '',
    },
    public: {
      version: pkg.version,
      appUrl: process.env.APP_URL || 'https://cubetrainer.net',
      githubUrl: 'https://github.com/maycon-jesus/cube-trainer',
      licenseUrl: 'https://github.com/maycon-jesus/cube-trainer/blob/main/LICENSE',
      buyMeCoffeeUrl: 'https://buymeacoffee.com/mayconjesus',
    },
  },
  app: {
    head: {
      title: 'Cube Trainer — Free Speedcubing Timer & Statistics',
      // htmlAttrs.lang and og:locale / og:locale:alternate are managed per-locale
      // by useLocaleHead({ seo: true }) in app.vue.
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'description', content: 'Free Rubik\'s Cube timer with WCA-style scrambles for 2x2, 3x3, Pyraminx and Megaminx, solve statistics, algorithm training and cube patterns.' },
        { name: 'theme-color', content: '#F56217' },
        // Open Graph
        { property: 'og:type', content: 'website' },
        { property: 'og:site_name', content: 'Cube Trainer' },
        { property: 'og:title', content: 'Cube Trainer — Free Speedcubing Timer & Statistics' },
        { property: 'og:description', content: 'Free Rubik\'s Cube timer with WCA-style scrambles for 2x2, 3x3, Pyraminx and Megaminx, solve statistics, algorithm training and cube patterns.' },
        { property: 'og:image', content: 'https://cubetrainer.net/og.png' },
        { property: 'og:image:width', content: '1200' },
        { property: 'og:image:height', content: '630' },
        { property: 'og:image:alt', content: 'Cube Trainer' },
        // Twitter Card (title/description fall back to og:*)
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:image', content: 'https://cubetrainer.net/og.png' },
        { name: 'twitter:image:alt', content: 'Cube Trainer' },
      ],
      link: [
        // Favicon
        { rel: 'icon', href: '/favicon.ico', sizes: '32x32' },
        { rel: 'icon', type: 'image/svg+xml', sizes: 'any', href: '/favicon.svg' },
        { rel: 'icon', type: 'image/png', sizes: '16x16', href: '/favicon-16x16.png' },
        { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32x32.png' },
        { rel: 'icon', type: 'image/png', sizes: '96x96', href: '/favicon-96x96.png' },
        { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' },
        // PWA
        // { rel: 'manifest', href: '/manifest.webmanifest' },
      ],
    },
  },
  typescript: {
    // Inclui lib/ no projeto do editor para o TS sugerir imports de lib/ (sem auto-import global).
    tsConfig: {
      include: ['../lib/**/*.ts'],
    },
    // O projeto de server/ (Nitro) também precisa enxergar lib/, senão o autocomplete não sugere nada de lib/ nele.
    serverTsConfig: {
      include: ['../lib/**/*.ts'],
    },
  },
  modules: [
    '@nuxtjs/sitemap',
    '@nuxt/eslint',
    '@nuxt/ui',
    '@nuxt/image',
    '@pinia/nuxt',
    '@nuxtjs/i18n',
    '@posthog/nuxt',
    // '@vite-pwa/nuxt',
  ],
  posthogConfig: {
    publicKey: process.env.POSTHOG_PUBLIC_KEY || '',
    host: process.env.POSTHOG_HOST || 'https://us.i.posthog.com',
    debug: process.env.POSTHOG_DEBUG === 'true',
    clientConfig: {
      person_profiles: 'identified_only',
    },
    serverConfig: {
      disabled: true
    },
  },
  fonts: {
    families: [
      { name: 'Inter', provider: 'google' },
      { name: 'JetBrains Mono', provider: 'google' },
    ],
  },
  i18n: {
    defaultLocale: 'en',
    strategy: 'prefix_except_default',
    // Absolute base URL — required so i18n can emit correct hreflang / canonical
    // links and og:url for the SEO head (useLocaleHead in app.vue).
    baseUrl: 'https://cubetrainer.net',
    experimental: {
      compactRoutes: true
    },
    locales: [
      { code: 'pt', name: 'Português', language: 'pt-BR', files: ['global/pt.json', 'pt.json'] },
      { code: 'en', name: 'English', language: 'en-US', file: 'en.json' },
      { code: 'es', name: 'Español', language: 'es-ES', file: 'es.json' },
      { code: 'zh', name: '简体中文', language: 'zh-CN', file: 'zh.json' },
    ],
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: 'i18n_locale',
      redirectOn: 'root',
    },
  },
  css: ['~/assets/css/main.css'],
  ui: {
    theme: {
      colors: ['primary', 'secondary', 'success', 'info', 'warning', 'error', 'neutral'],
    },
  },
  colorMode: {
    preference: 'dark',
    fallback: 'dark',
    storageKey: 'cube-trainer-color-mode',
  },
  icon: {
    clientBundle: {
      scan: true,
    },
  },
  // pwa: {
  //   registerType: 'autoUpdate',
  //   workbox: {
  //     globPatterns: ['**/*.{js,css,html,png,svg,ico,json,woff2}'],
  //     navigateFallback: '/',
  //   },
  //   manifest: {
  //     name: 'Cube Trainer',
  //     short_name: 'Cube Trainer',
  //     description: 'Free Rubik\'s Cube timer with WCA-style scrambles for 2x2, 3x3, Pyraminx and Megaminx, solve statistics, algorithm training and cube patterns.',
  //     lang: 'en',
  //     dir: 'ltr',
  //     start_url: '/',
  //     scope: '/',
  //     display_override: ['minimal-ui'],
  //     display: 'standalone',
  //     orientation: 'portrait',
  //     background_color: '#060708',
  //     theme_color: '#F56217',
  //     categories: ['utilities', 'productivity'],
  //     icons: [
  //       {
  //         src: '/pwa-192x192.png',
  //         sizes: '192x192',
  //         type: 'image/png',
  //       },
  //       {
  //         src: '/pwa-512x512.png',
  //         sizes: '512x512',
  //         type: 'image/png',
  //       },
  //       {
  //         src: '/maskable-512x512.png',
  //         sizes: '512x512',
  //         type: 'image/png',
  //         purpose: 'maskable',
  //       },
  //     ],
  //   },
  // },
  eslint: {
    config: {
      stylistic: false
    }
  },
  sitemap: {
    zeroRuntime: true,
    xsl: false,
  },
  prerender: {
    crawlLinks: true,
    routes: ['/', '/pt', '/es', '/zh']
  },
  imports: {
    dirs: [
      '~/composables/**',
      "~/shared/types/**"
    ]
  },
  ...(process.env.IS_LOCAL === "true" ? {} : {
    image: {
      provider: 'cloudflare',
      cloudflare: {
        baseURL: 'https://cubetrainer.net'
      }
    },
  })
})