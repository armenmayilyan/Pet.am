import type { AnimalCategory, CategoryFilter } from '@/config/animal-categories'
import type { Locale } from '@/i18n'

/** A text given in every interface language. */
export type L = Record<Locale, string>

export type TopicKey = 'stories' | 'questions' | 'tips' | 'meetups'
export type CityKey = 'yerevan' | 'gyumri' | 'vanadzor' | 'abovyan'
export type StatKey = 'owners' | 'pets' | 'clinics' | 'postsWeek'

export interface DemoStat {
  key: StatKey
  value: number
}

export interface DemoGroup {
  id: number
  /** 'all' marks something meant for owners of any animal. */
  category: CategoryFilter
  name: L
  emoji: string
  members: number
}

export interface DemoOwner {
  id: number
  /** Their profile on the server. */
  username: string
  category: AnimalCategory
  name: L
  initials: L
  petEmoji: string
  pet: L
  district: L
  interest: L
}

export interface DemoEvent {
  id: number
  /** 'all' marks something meant for owners of any animal. */
  category: CategoryFilter
  day: string
  month: L
  title: L
  place: L
  going: number
}

export interface DemoClinic {
  id: number
  name: L
  city: CityKey
  address: L
  rating: number
  reviews: number
  hours: L
  openNow: boolean
  services: L[]
  animals: AnimalCategory[]
  sponsored: boolean
}

export interface DemoAd {
  id: number
  advertiser: L
  emoji: string
  title: L
  text: L
  cta: L
  tint: string
}
