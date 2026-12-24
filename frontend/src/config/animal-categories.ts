/** Animal categories used across the site. Labels live in the i18n files under `categories`. */
export const animalCategories = [
  { key: 'dogs', emoji: '🐶' },
  { key: 'cats', emoji: '🐱' },
  { key: 'birds', emoji: '🦜' },
  { key: 'rodents', emoji: '🐹' },
  { key: 'fish', emoji: '🐠' },
  { key: 'reptiles', emoji: '🦎' },
  { key: 'other', emoji: '🐴' },
] as const

export type AnimalCategory = (typeof animalCategories)[number]['key']

/** What the visitor has selected: one category or everything. */
export type CategoryFilter = AnimalCategory | 'all'

export const isAnimalCategory = (value: unknown): value is AnimalCategory =>
  animalCategories.some((category) => category.key === value)

export const categoryEmoji = Object.fromEntries(
  animalCategories.map((category) => [category.key, category.emoji]),
) as Record<AnimalCategory, string>
