export interface DemoStat {
  label: string
  value: string
}

export interface DemoGroup {
  id: number
  name: string
  emoji: string
  members: number
}

export interface DemoPost {
  id: number
  author: string
  initials: string
  pet: string
  city: string
  time: string
  topic: 'Истории' | 'Вопросы' | 'Советы' | 'Встречи'
  text: string
  photo: { emoji: string; tint: string } | null
  likes: number
  comments: number
}

export interface DemoOwner {
  id: number
  name: string
  initials: string
  petEmoji: string
  pet: string
  district: string
  interest: string
}

export interface DemoEvent {
  id: number
  day: string
  month: string
  title: string
  place: string
  going: number
}

export interface DemoClinic {
  id: number
  name: string
  city: string
  address: string
  rating: number
  reviews: number
  hours: string
  openNow: boolean
  services: string[]
  sponsored: boolean
}

export interface DemoAd {
  id: number
  advertiser: string
  emoji: string
  title: string
  text: string
  cta: string
  tint: string
}
