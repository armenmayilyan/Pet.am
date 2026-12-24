import type { AnimalCategory } from '@/config/animal-categories'
import type { L, TopicKey } from '@/types/demo'

/** Demo content arrives in three languages; what people write is a plain string. */
export type Text = L | string

export interface ApiUser {
  id: number
  username: string
  name: Text
  initials: Text
  is_guest: boolean
}

export interface ApiComment {
  id: number
  post_id: number
  /** The top-level comment this one answers; null for a top-level comment. */
  parent_id: number | null
  client_id: string | null
  author: ApiUser
  /** Set when the comment answers another reply in the thread. */
  reply_to: ApiUser | null
  text: Text
  created_at: string
}

export interface ApiPost {
  id: number
  category: AnimalCategory
  topic: TopicKey
  author: ApiUser
  text: Text
  pet: Text | null
  city: Text | null
  photo: { emoji: string; tint: string } | null
  created_at: string
  /** Changed by the author after publishing. */
  edited: boolean
  likes_count: number
  /** Grows with every change of the likes; an update with a lower number is out of date. */
  likes_revision: number
  liked: boolean
  comments: ApiComment[]
}

export interface ApiProfile extends ApiUser {
  city: Text | null
  bio: Text | null
  pets: { emoji: string; name: Text }[]
  joined_at: string
  is_me: boolean
  stats: { posts: number; comments: number; likes_received: number }
  posts: ApiPost[]
}

export interface ApiNotification {
  id: number
  type: 'like' | 'comment' | 'reply'
  actor: ApiUser
  post_id: number
  comment_id: number | null
  /** The comment's text, or the liked post's. */
  excerpt: Text | null
  read: boolean
  created_at: string
}

export interface ApiSession {
  token: string
  user: ApiUser
}

export interface ApiConfig {
  live: { enabled: boolean; key: string; channel: string }
}

/** Messages the server pushes over the live connection. */
export interface LiveEvents {
  'post.likes': {
    event_id: string
    post_id: number
    likes_count: number
    likes_revision: number
    user_id: number
    liked: boolean
  }
  'comment.created': { event_id: string; comment: ApiComment }
  'comment.deleted': { event_id: string; post_id: number; comment_ids: number[] }
  'user.updated': { event_id: string; user: ApiUser }
  /** Posts in messages to everyone carry no "liked": that differs per viewer. */
  'post.created': { event_id: string; post: Omit<ApiPost, 'liked'> }
  'post.updated': { event_id: string; post: Omit<ApiPost, 'liked' | 'comments'> }
  'post.deleted': { event_id: string; post_id: number }
  /** Arrives on the private channel of the person it is addressed to. */
  'notification.created': { event_id: string; notification: ApiNotification }
  /** No longer true (the like was taken back) and deleted on the server. */
  'notification.deleted': { event_id: string; ids: number[] }
}
