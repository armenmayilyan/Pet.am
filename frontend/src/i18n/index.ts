import { createI18n } from 'vue-i18n'

import en from './locales/en'
import hy from './locales/hy'
import ru from './locales/ru'

export const locales = ['hy', 'ru', 'en'] as const
export type Locale = (typeof locales)[number]

/** The Russian file is the reference: the other locales must have the same keys. */
export type Messages = typeof ru

export const defaultLocale: Locale = 'hy'

export const localeLabels: Record<Locale, string> = {
  hy: 'ՀԱՅ',
  ru: 'РУС',
  en: 'ENG',
}

/** BCP 47 tags used for number formatting. */
export const numberLocales: Record<Locale, string> = {
  hy: 'hy-AM',
  ru: 'ru-RU',
  en: 'en-US',
}

const STORAGE_KEY = 'pet-am.locale'

const isLocale = (value: unknown): value is Locale => locales.includes(value as Locale)

const readSavedLocale = (): Locale => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return isLocale(saved) ? saved : defaultLocale
  } catch {
    return defaultLocale
  }
}

const i18n = createI18n({
  legacy: false,
  locale: readSavedLocale(),
  fallbackLocale: 'ru',
  messages: { hy, ru, en },
})

export const setLocale = (locale: Locale) => {
  i18n.global.locale.value = locale
  document.documentElement.lang = locale
  try {
    localStorage.setItem(STORAGE_KEY, locale)
  } catch {
    // Storage can be unavailable (private mode); the choice then lasts for this visit only.
  }
}

document.documentElement.lang = i18n.global.locale.value

export default i18n
