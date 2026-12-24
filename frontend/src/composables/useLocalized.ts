import { useI18n } from 'vue-i18n'

import { numberLocales, type Locale } from '@/i18n'
import type { L } from '@/types/demo'

/**
 * Helpers for locale-aware numbers and for texts that may carry their own translations:
 * demo content comes in three languages, what people write is a plain string.
 */
export function useLocalized() {
  const { locale } = useI18n()

  /** Picks the text for the current interface language. */
  const tr = (text: L | string) =>
    typeof text === 'string' ? text : text[locale.value as Locale]

  /** Formats a number with the current language's digit grouping. */
  const num = (value: number) => value.toLocaleString(numberLocales[locale.value as Locale])

  return { tr, num }
}
