import { ref } from 'vue'
import { defineStore } from 'pinia'

import { api } from '@/services/api'
import type { ApiNotification } from '@/types/api'

/** The signed-in person's notifications about likes, comments and replies. */
export const useNotificationsStore = defineStore('notifications', () => {
  const items = ref<ApiNotification[]>([])
  const unread = ref(0)
  /** Withdrawn ones, so a late "created" message cannot bring one back. */
  const removed = new Set<number>()

  const load = async () => {
    try {
      const { data, meta } = await api.notifications()
      items.value = data
      unread.value = meta.unread
    } catch {
      // Not worth interrupting the visitor; the next load or live event corrects it.
    }
  }

  /** A notification pushed by the server. The same one arriving twice is counted once. */
  const add = (notification: ApiNotification) => {
    if (removed.has(notification.id) || items.value.some((item) => item.id === notification.id)) return
    items.value = [notification, ...items.value].slice(0, 30)
    if (!notification.read) unread.value++
  }

  const markRead = async () => {
    if (unread.value === 0) return
    const before = unread.value
    unread.value = 0
    try {
      await api.readNotifications()
      items.value = items.value.map((item) => ({ ...item, read: true }))
    } catch {
      unread.value = before
    }
  }

  const clear = () => {
    items.value = []
    unread.value = 0
  }

  const drop = (gone: (item: ApiNotification) => boolean) => {
    const dropped = items.value.filter(gone)
    if (dropped.length === 0) return
    items.value = items.value.filter((item) => !gone(item))
    unread.value = Math.max(0, unread.value - dropped.filter((item) => !item.read).length)
  }

  /** The server deleted these: what they were about is no longer true. */
  const remove = (ids: number[]) => {
    ids.forEach((id) => removed.add(id))
    drop((item) => ids.includes(item.id))
  }

  /** A deleted post or comment takes its notifications with it (the database does the same). */
  const forgetPost = (postId: number) => drop((item) => item.post_id === postId)
  const forgetComments = (ids: number[]) =>
    drop((item) => item.comment_id !== null && ids.includes(item.comment_id))

  return { items, unread, load, add, markRead, clear, remove, forgetPost, forgetComments }
})
