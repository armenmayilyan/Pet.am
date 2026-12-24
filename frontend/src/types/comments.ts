import type { PendingComment } from '@/stores/feed'
import type { ApiComment } from '@/types/api'

/** A comment prepared for display: saved on the server, or still on its way there. */
export interface ViewComment {
  key: string
  /** The saved comment; null while it is being sent. */
  comment: ApiComment | null
  /** The unsent comment; null once the server has it. */
  pending: PendingComment | null
  mine: boolean
  author: string
  initials: string
  /** Profile to link to. */
  username: string | null
  time: string
  text: string
  /** Name of the person a reply addresses, when it answers another reply. */
  mention: string | null
}

export interface ViewThread {
  root: ViewComment
  replies: ViewComment[]
}
