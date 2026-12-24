import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'

import { api, ApiError, type PostInput } from '@/services/api'
import { connectLive, type LiveConnection, type LiveStatus } from '@/services/live'
import { useNotificationsStore } from '@/stores/notifications'
import { useSessionStore } from '@/stores/session'
import { useToastsStore } from '@/stores/toasts'
import type { ApiComment, ApiPost, ApiProfile, ApiUser, LiveEvents } from '@/types/api'

/** A comment the visitor has written that the server has not confirmed yet. */
export interface PendingComment {
  /** Identifies this attempt to the server: a retry with the same id never creates a duplicate. */
  clientId: string
  postId: number
  /** The comment being answered (a top-level one or a reply); null for a top-level comment. */
  answered: ApiComment | null
  text: string
  status: 'sending' | 'failed'
}

export const COMMENT_MAX_LENGTH = 500
const POLL_INTERVAL = 15_000
const REMEMBERED_EVENTS = 1000

export const uuid = () =>
  typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : // crypto.randomUUID needs HTTPS or localhost; this works everywhere.
      '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) =>
        (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0]! & (15 >> (+c / 4)))).toString(16),
      )

const byAge = (a: ApiComment, b: ApiComment) =>
  a.created_at.localeCompare(b.created_at) || a.id - b.id

/**
 * Posts, likes and comments: loaded from the server, changed through the server,
 * and kept current by live events. Every update can safely arrive twice or out of order.
 */
export const useFeedStore = defineStore('feed', () => {
  const session = useSessionStore()
  const toasts = useToastsStore()
  const notifications = useNotificationsStore()

  /** Every post we know, whether it came with the feed or with a profile. */
  const posts = ref(new Map<number, ApiPost>())
  const feedIds = ref<number[]>([])
  const status = ref<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const liveStatus = ref<LiveStatus>('connecting')
  const pending = ref<PendingComment[]>([])
  /** The latest profile change announced by the server, for pages that show a profile. */
  const updatedUser = ref<ApiUser | null>(null)

  const feed = computed(() =>
    feedIds.value.map((id) => posts.value.get(id)).filter((post): post is ApiPost => !!post),
  )

  // --- Protection against duplicates and stale data -------------------------------------------

  /** Ids of live events already handled; the same event delivered again is ignored. */
  const seenEvents = new Set<string>()
  const isNewEvent = (id: string) => {
    if (seenEvents.has(id)) return false
    seenEvents.add(id)
    if (seenEvents.size > REMEMBERED_EVENTS) seenEvents.delete(seenEvents.values().next().value!)
    return true
  }

  /** Deleted comments and posts, so a late "created" message cannot bring one back. */
  const deletedComments = new Set<number>()
  const deletedPosts = new Set<number>()

  /** Posts whose like is being saved: the wanted state, and whether a request is running. */
  const likeSync = new Map<number, { wanted: boolean; saved: boolean }>()

  const putPost = (incoming: ApiPost) => {
    if (deletedPosts.has(incoming.id)) return
    const known = posts.value.get(incoming.id)
    const post = { ...incoming, comments: incoming.comments.filter((c) => !deletedComments.has(c.id)) }

    if (known && (known.likes_revision > post.likes_revision || likeSync.has(post.id))) {
      // What we already show is newer than this answer, or is the visitor's unsaved click.
      post.likes_count = known.likes_count
      post.likes_revision = known.likes_revision
      post.liked = known.liked
    }
    posts.value.set(post.id, post)
  }

  // --- Loading --------------------------------------------------------------------------------

  /** `quiet` reloads in the background: no spinner, and a failure leaves the page as it is. */
  const load = async (quiet = false) => {
    if (!quiet) status.value = 'loading'
    try {
      await session.ensure()
      const list = await api.posts()
      list.forEach(putPost)
      feedIds.value = list.map((post) => post.id).filter((id) => !deletedPosts.has(id))
      status.value = 'ready'
    } catch {
      if (!quiet) status.value = 'error'
    }
  }

  /** One post, for its own page. */
  const loadPost = async (id: number) => {
    await session.ensure()
    putPost(await api.post(id))
  }

  const loadProfile = async (username: string): Promise<ApiProfile> => {
    await session.ensure()
    const profile = await api.profile(username)
    profile.posts.forEach(putPost)
    return profile
  }

  // --- Posts ----------------------------------------------------------------------------------

  const dropPost = (id: number) => {
    deletedPosts.add(id)
    posts.value.delete(id)
    feedIds.value = feedIds.value.filter((other) => other !== id)
    pending.value = pending.value.filter((item) => item.postId !== id)
    notifications.forgetPost(id)
  }

  const showInFeed = (post: ApiPost) => {
    putPost(post)
    // Newest first; a post already listed (our own answer and the live event) is not listed twice.
    if (posts.value.has(post.id) && !feedIds.value.includes(post.id)) {
      feedIds.value = [post.id, ...feedIds.value]
    }
  }

  /** Publishes a post. Throws ApiError so the form can show what is wrong and keep the text. */
  const createPost = async (input: PostInput, clientId: string) => {
    showInFeed(await api.createPost(input, clientId))
  }

  const updatePost = async (id: number, input: PostInput) => {
    putPost(await api.updatePost(id, input))
  }

  const deletePost = async (id: number) => {
    try {
      await api.deletePost(id)
    } catch (error) {
      // "Not found" means it is already gone, which is what was asked for.
      if (!(error instanceof ApiError && error.kind === 'notFound')) throw error
    }
    dropPost(id)
  }

  // --- Likes ----------------------------------------------------------------------------------

  const toggleLike = async (postId: number) => {
    const post = posts.value.get(postId)
    if (!post) return

    // Show the click at once; the server confirms or corrects it.
    const before = post.liked
    const wanted = !post.liked
    post.liked = wanted
    post.likes_count += wanted ? 1 : -1

    const running = likeSync.get(postId)
    if (running) {
      // A request is already on its way: it will send the latest wish when it finishes.
      running.wanted = wanted
      return
    }

    const sync = { wanted, saved: before }
    likeSync.set(postId, sync)
    try {
      let sent: boolean
      let saved: ApiPost
      do {
        sent = sync.wanted
        saved = await api.setLike(postId, sent)
        sync.saved = sent
      } while (sync.wanted !== sent)

      likeSync.delete(postId)
      const current = posts.value.get(postId)
      if (current) {
        current.liked = saved.liked
        if (saved.likes_revision >= current.likes_revision) {
          current.likes_count = saved.likes_count
          current.likes_revision = saved.likes_revision
        }
      }
    } catch (error) {
      likeSync.delete(postId)
      toasts.show(errorMessage(error, 'errors.like'))

      // Put the heart back to the last state the server confirmed. This must not depend on
      // another request: with the network down, that one would fail as well.
      const current = posts.value.get(postId)
      if (current && current.liked !== sync.saved) {
        current.likes_count += sync.saved ? 1 : -1
        current.liked = sync.saved
      }
      // Then ask the server, in case the request did reach it before failing.
      await load(true)
    }
  }

  // --- Comments -------------------------------------------------------------------------------

  const putComment = (comment: ApiComment) => {
    // Deleted, or a reply to something deleted (the database removes those together).
    if (deletedComments.has(comment.id) || deletedComments.has(comment.parent_id ?? -1)) return

    // The server's copy replaces the "sending…" placeholder, whichever of the two
    // (the answer to our request or the live event) arrives first.
    if (comment.client_id && session.isMe(comment.author.id)) {
      pending.value = pending.value.filter((item) => item.clientId !== comment.client_id)
    }

    const post = posts.value.get(comment.post_id)
    if (!post) return
    const index = post.comments.findIndex((item) => item.id === comment.id)
    if (index >= 0) post.comments[index] = comment
    else post.comments.push(comment)
    post.comments.sort(byAge)
  }

  const dropComments = (postId: number, ids: number[]) => {
    ids.forEach((id) => deletedComments.add(id))
    notifications.forgetComments(ids)
    const post = posts.value.get(postId)
    if (post) {
      post.comments = post.comments.filter(
        (comment) => !ids.includes(comment.id) && !ids.includes(comment.parent_id ?? -1),
      )
    }
    // Unsent replies to something that no longer exists have nowhere to go.
    pending.value = pending.value.filter(
      (item) =>
        !item.answered ||
        (!ids.includes(item.answered.id) && !ids.includes(item.answered.parent_id ?? -1)),
    )
  }

  const send = async (item: PendingComment) => {
    item.status = 'sending'
    try {
      // Answering a reply: the server files it under the same top-level comment.
      putComment(
        await api.createComment(item.postId, item.text, item.clientId, item.answered?.id ?? null),
      )
      pending.value = pending.value.filter((other) => other.clientId !== item.clientId)
    } catch (error) {
      // Keep the text on screen with a "retry" button; nothing the visitor typed is lost.
      item.status = 'failed'
      toasts.show(errorMessage(error, 'errors.comment'))
    }
  }

  /** Returns false when there is nothing to send. */
  const addComment = (postId: number, text: string, answered: ApiComment | null = null) => {
    const trimmed = text.trim().slice(0, COMMENT_MAX_LENGTH)
    if (trimmed === '') return false

    pending.value.push({ clientId: uuid(), postId, answered, text: trimmed, status: 'sending' })
    void send(pending.value.at(-1)!)
    return true
  }

  const retryComment = (clientId: string) => {
    const item = pending.value.find((other) => other.clientId === clientId)
    if (item && item.status === 'failed') void send(item)
  }

  const discardComment = (clientId: string) => {
    pending.value = pending.value.filter((item) => item.clientId !== clientId)
  }

  const deleteComment = async (comment: ApiComment) => {
    const post = posts.value.get(comment.post_id)
    if (!post) return

    const before = [...post.comments]
    const ids = post.comments
      .filter((item) => item.id === comment.id || item.parent_id === comment.id)
      .map((item) => item.id)
    dropComments(comment.post_id, ids)

    try {
      await api.deleteComment(comment.id)
    } catch (error) {
      // "Not found" means someone (another tab) already deleted it: that is what we wanted.
      if (error instanceof ApiError && error.kind === 'notFound') return
      ids.forEach((id) => deletedComments.delete(id))
      post.comments = before
      toasts.show(errorMessage(error, 'errors.delete'))
    }
  }

  // --- Live updates ---------------------------------------------------------------------------

  const renameUser = (user: ApiUser) => {
    updatedUser.value = user
    if (session.isMe(user.id)) session.setUser(user)
    for (const post of posts.value.values()) {
      if (post.author.id === user.id) post.author = user
      for (const comment of post.comments) {
        if (comment.author.id === user.id) comment.author = user
        if (comment.reply_to?.id === user.id) comment.reply_to = user
      }
    }
  }

  const handleEvent = <K extends keyof LiveEvents>(name: K, payload: LiveEvents[K]) => {
    if (!isNewEvent(payload.event_id)) return

    if (name === 'post.likes') {
      const event = payload as LiveEvents['post.likes']
      const post = posts.value.get(event.post_id)
      // The message carries the total, so an older one is simply dropped.
      if (!post || event.likes_revision <= post.likes_revision) return
      post.likes_revision = event.likes_revision
      if (likeSync.has(post.id)) return
      post.likes_count = event.likes_count
      // The visitor liked it in another tab or on another device.
      if (session.isMe(event.user_id)) post.liked = event.liked
    } else if (name === 'comment.created') {
      putComment((payload as LiveEvents['comment.created']).comment)
    } else if (name === 'comment.deleted') {
      const event = payload as LiveEvents['comment.deleted']
      dropComments(event.post_id, event.comment_ids)
    } else if (name === 'user.updated') {
      renameUser((payload as LiveEvents['user.updated']).user)
    } else if (name === 'post.created') {
      const { post } = payload as LiveEvents['post.created']
      // Somebody else's new post; our own is already there with its real "liked" state.
      if (!posts.value.has(post.id)) showInFeed({ ...post, liked: false })
    } else if (name === 'post.updated') {
      const { post } = payload as LiveEvents['post.updated']
      const known = posts.value.get(post.id)
      // Only what the author can edit; likes and comments have their own messages.
      if (known) Object.assign(known, { text: post.text, category: post.category, topic: post.topic, edited: post.edited })
    } else if (name === 'post.deleted') {
      dropPost((payload as LiveEvents['post.deleted']).post_id)
    } else if (name === 'notification.created') {
      notifications.add((payload as LiveEvents['notification.created']).notification)
    } else if (name === 'notification.deleted') {
      notifications.remove((payload as LiveEvents['notification.deleted']).ids)
    }
  }

  let started = false
  let live: LiveConnection | null = null
  let poll: ReturnType<typeof setInterval> | undefined

  /** Loads the feed and opens the live connection. Safe to call from every page. */
  const start = async () => {
    if (started) return
    started = true

    await load()

    try {
      const config = await api.config()
      live = connectLive(config.live, {
        onEvent: handleEvent,
        onStatus: (value) => (liveStatus.value = value),
        // Whatever happened while we were disconnected is in a fresh copy of the data.
        onReconnect: () => {
          void load(true)
          void notifications.load()
        },
      })
      live.setUser(session.user?.id ?? null)
    } catch {
      liveStatus.value = 'offline'
    }

    void notifications.load()

    // Without a live connection, fall back to asking the server regularly.
    poll = setInterval(() => {
      const connected = liveStatus.value === 'live' || liveStatus.value === 'connecting'
      if ((connected && status.value !== 'error') || document.hidden) return
      void load(status.value === 'ready')
      void notifications.load()
    }, POLL_INTERVAL)
  }

  // Signing in or out changes whose likes and notifications are shown.
  watch(
    () => session.user?.id,
    (id, previous) => {
      if (!started || id === previous) return
      live?.setUser(id ?? null)
      // The first sign-in of a visit is covered by the first load.
      if (previous === undefined) return
      notifications.clear()
      likeSync.clear()
      pending.value = []
      void load(true)
      void notifications.load()
    },
  )

  const stop = () => {
    live?.stop()
    clearInterval(poll)
    started = false
  }

  return {
    posts,
    feed,
    status,
    liveStatus,
    pending,
    updatedUser,
    start,
    stop,
    load,
    loadProfile,
    loadPost,
    createPost,
    updatePost,
    deletePost,
    toggleLike,
    addComment,
    retryComment,
    discardComment,
    deleteComment,
    handleEvent,
  }
})

const errorMessage = (error: unknown, fallback: string) => {
  if (error instanceof ApiError) {
    if (error.kind === 'network') return 'errors.network'
    if (error.kind === 'rateLimit') return 'errors.rateLimit'
  }
  return fallback
}
