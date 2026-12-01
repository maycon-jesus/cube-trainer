export default defineAppConfig({
  ui: {
    // Base palettes; the active theme overrides the semantic tokens (see config/themes.ts).
    colors: {
      primary: 'orange',
      secondary: 'blue',
      success: 'green',
      info: 'sky',
      warning: 'amber',
      error: 'rose',
      neutral: 'zinc',
    },
    icons: {
      // Keep Nuxt UI's internal icons consistent with the app's MDI set.
      arrowLeft: 'i-mdi-arrow-left',
      arrowRight: 'i-mdi-arrow-right',
      check: 'i-mdi-check',
      chevronDown: 'i-mdi-chevron-down',
      chevronLeft: 'i-mdi-chevron-left',
      chevronRight: 'i-mdi-chevron-right',
      chevronUp: 'i-mdi-chevron-up',
      close: 'i-mdi-close',
      loading: 'i-mdi-loading',
      menu: 'i-mdi-menu',
      minus: 'i-mdi-minus',
      plus: 'i-mdi-plus',
      search: 'i-mdi-magnify',
      upload: 'i-mdi-upload',
    },
  },
})
