import 'i18next'

import type en from './locales/en.json'

// Teaches i18next the shape of our catalogue, so a typo in a t() key is a build error rather than a
// string that silently renders as the key itself. en.json is the reference; vi.json and ja.json mirror
// its keys (index.ts makes a missing one a build error too).
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation'
    resources: { translation: typeof en }
  }
}
