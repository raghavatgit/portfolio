import { defineConfig } from 'vite'

export default defineConfig({
  // The CSS minifier folds `font-stretch: 125%` into the `font` shorthand, which browsers reject,
  // and every title falls back to the body font. The file is small enough to ship as written.
  build: { cssMinify: false, assetsInlineLimit: 0, rollupOptions: { input: ['index.html', '404.html'] } }, // files stay files: the content rules allow no data: downloads
})
