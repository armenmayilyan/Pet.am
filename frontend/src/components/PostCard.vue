<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'

import CommentThread from '@/components/CommentThread.vue'
import { useLocalized } from '@/composables/useLocalized'
import { useTimeAgo } from '@/composables/useTimeAgo'
import { categoryEmoji } from '@/config/animal-categories'
import { ApiError } from '@/services/api'
import { COMMENT_MAX_LENGTH, useFeedStore, type PendingComment } from '@/stores/feed'
import { useToastsStore } from '@/stores/toasts'
import { useSessionStore } from '@/stores/session'
import type { ApiComment, ApiPost } from '@/types/api'
import type { ViewComment, ViewThread } from '@/types/comments'
import type { TopicKey } from '@/types/demo'

const props = defineProps<{
  post: ApiPost
  /** On the post's own page the comments are open from the start. */
  expanded?: boolean
}>()

const { t } = useI18n()
const { tr, num } = useLocalized()
const feed = useFeedStore()
const session = useSessionStore()
const timeAgo = useTimeAgo()
const toasts = useToastsStore()

const topicClass: Record<TopicKey, string> = {
  stories: 'bg-emerald-100 text-emerald-800',
  questions: 'bg-amber-100 text-amber-800',
  tips: 'bg-sky-100 text-sky-800',
  meetups: 'bg-violet-100 text-violet-800',
}

const profileLink = computed(() => ({
  name: 'profile',
  params: { username: props.post.author.username },
}))

// Comments: saved ones from the server plus the visitor's unsent ones, grouped into threads.
const saved = (comment: ApiComment): ViewComment => ({
  key: `c${comment.id}`,
  comment,
  pending: null,
  mine: session.isMe(comment.author.id),
  author: tr(comment.author.name),
  initials: tr(comment.author.initials),
  username: comment.author.username,
  time: timeAgo(comment.created_at),
  text: tr(comment.text),
  mention: comment.reply_to ? tr(comment.reply_to.name) : null,
})

const unsent = (item: PendingComment): ViewComment => ({
  key: `p${item.clientId}`,
  comment: null,
  pending: item,
  mine: true,
  author: session.user ? tr(session.user.name) : '',
  initials: session.user ? tr(session.user.initials) : '',
  username: session.user?.username ?? null,
  time: '',
  text: item.text,
  // Answering a reply names its author, exactly as the server will.
  mention: item.answered?.parent_id ? tr(item.answered.author.name) : null,
})

const ownPending = computed(() => feed.pending.filter((item) => item.postId === props.post.id))

/** The top-level comment a pending reply belongs under. */
const rootOf = (item: PendingComment) => item.answered?.parent_id ?? item.answered?.id ?? null

const threads = computed<ViewThread[]>(() => [
  ...props.post.comments
    .filter((comment) => comment.parent_id === null)
    .map((root) => ({
      root: saved(root),
      replies: [
        ...props.post.comments.filter((c) => c.parent_id === root.id).map(saved),
        ...ownPending.value.filter((item) => rootOf(item) === root.id).map(unsent),
      ],
    })),
  ...ownPending.value
    .filter((item) => item.answered === null)
    .map((item) => ({ root: unsent(item), replies: [] })),
])

const commentCount = computed(() =>
  threads.value.reduce((total, thread) => total + 1 + thread.replies.length, 0),
)

const commentsOpen = ref(props.expanded)
const draft = ref('')
const input = useTemplateRef<HTMLInputElement>('input')
const canSend = computed(() => draft.value.trim() !== '')
const panelId = computed(() => `post-${props.post.id}-comments`)

const toggleComments = async () => {
  commentsOpen.value = !commentsOpen.value
  if (commentsOpen.value) {
    await nextTick()
    input.value?.focus()
  }
}

const send = () => {
  if (feed.addComment(props.post.id, draft.value)) draft.value = ''
  input.value?.focus()
}

// The author's own controls
const mine = computed(() => session.isMe(props.post.author.id))
const editing = ref(false)
const editText = ref('')
const confirmingDelete = ref(false)
const busy = ref(false)

const failure = (error: unknown, fallback: string) => {
  const kind = error instanceof ApiError ? error.kind : 'server'
  toasts.show(kind === 'network' ? 'errors.network' : kind === 'rateLimit' ? 'errors.rateLimit' : fallback)
}

const startEdit = () => {
  editText.value = tr(props.post.text)
  confirmingDelete.value = false
  editing.value = true
}

const saveEdit = async () => {
  const body = editText.value.trim()
  if (body === '' || busy.value) return
  busy.value = true
  try {
    await feed.updatePost(props.post.id, { body, category: props.post.category, topic: props.post.topic })
    editing.value = false
  } catch (error) {
    failure(error, 'errors.postSave')
  } finally {
    busy.value = false
  }
}

const remove = async () => {
  if (busy.value) return
  busy.value = true
  try {
    await feed.deletePost(props.post.id)
    toasts.show('home.post.deleted', 'success')
  } catch (error) {
    failure(error, 'errors.postDelete')
    busy.value = false
    confirmingDelete.value = false
  }
}

const share = async () => {
  const link = `${location.origin}/p/${props.post.id}`
  try {
    // The clipboard API needs HTTPS or localhost; elsewhere fall back to the old way.
    if (navigator.clipboard) await navigator.clipboard.writeText(link)
    else {
      const field = Object.assign(document.createElement('textarea'), { value: link })
      document.body.append(field)
      field.select()
      const copied = document.execCommand('copy')
      field.remove()
      if (!copied) throw new Error('copy failed')
    }
    toasts.show('home.post.linkCopied', 'success')
  } catch {
    toasts.show('errors.copy')
  }
}
</script>

<template>
  <article data-test="post" class="rounded-2xl border border-slate-200 bg-white p-5">
    <header class="flex items-center gap-3">
      <RouterLink
        :to="profileLink"
        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-semibold text-emerald-800 hover:ring-2 hover:ring-emerald-300"
        :aria-label="tr(post.author.name)"
      >
        {{ tr(post.author.initials) }}
      </RouterLink>
      <div class="min-w-0">
        <RouterLink :to="profileLink" data-test="post-author" class="text-sm font-semibold hover:underline">
          {{ tr(post.author.name) }}
        </RouterLink>
        <div class="truncate text-xs text-slate-500">
          {{ categoryEmoji[post.category] }}
          {{ [post.pet, post.city].filter((part) => part !== null).map(tr).join(' · ') }}
        </div>
      </div>
      <div class="ml-auto shrink-0 text-right">
        <span class="rounded-full px-2 py-0.5 text-xs font-semibold" :class="topicClass[post.topic]">
          {{ t(`home.topics.${post.topic}`) }}
        </span>
        <RouterLink
          :to="{ name: 'post', params: { id: post.id } }"
          data-test="post-link"
          class="mt-1 block text-xs text-slate-400 hover:underline"
        >
          {{ timeAgo(post.created_at) }}<template v-if="post.edited"> · {{ t('home.post.edited') }}</template>
        </RouterLink>
      </div>
    </header>

    <form v-if="editing" data-test="post-edit-form" class="mt-3 space-y-2" @submit.prevent="saveEdit">
      <textarea
        v-model="editText"
        data-test="post-edit-input"
        rows="3"
        maxlength="2000"
        :aria-label="t('home.post.edit')"
        class="field-sizing-content max-h-80 w-full resize-none rounded-xl bg-slate-100 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-400"
      />
      <div class="flex gap-2">
        <button
          type="submit"
          :disabled="busy || editText.trim() === ''"
          class="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:bg-slate-300"
        >
          {{ t('home.post.save') }}
        </button>
        <button
          type="button"
          class="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-500 hover:bg-slate-100"
          @click="editing = false"
        >
          {{ t('home.post.cancel') }}
        </button>
      </div>
    </form>
    <p v-else data-test="post-text" class="mt-3 break-words whitespace-pre-line text-slate-800">
      {{ tr(post.text) }}
    </p>

    <div
      v-if="post.photo"
      class="mt-3 flex h-48 items-center justify-center rounded-xl bg-gradient-to-br text-7xl"
      :class="post.photo.tint"
    >
      {{ post.photo.emoji }}
    </div>

    <footer class="mt-3 flex items-center gap-1 border-t border-slate-100 pt-2 text-sm">
      <button
        type="button"
        data-test="like"
        class="flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-rose-400"
        :class="post.liked ? 'text-rose-600' : 'text-slate-600'"
        :aria-pressed="post.liked"
        :aria-label="`${t('home.post.like')}: ${post.likes_count}`"
        @click="feed.toggleLike(post.id)"
      >
        <span
          class="text-base leading-none transition-transform"
          :class="post.liked ? 'scale-125' : ''"
        >
          {{ post.liked ? '♥' : '♡' }}
        </span>
        <span data-test="like-count">{{ num(post.likes_count) }}</span>
        <span class="hidden sm:inline">{{ t('home.post.like') }}</span>
      </button>

      <button
        type="button"
        data-test="comments-toggle"
        class="flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-emerald-400"
        :class="commentsOpen ? 'bg-emerald-50 text-emerald-700' : 'text-slate-600'"
        :aria-expanded="commentsOpen"
        :aria-controls="panelId"
        :aria-label="`${t('home.post.comments')}: ${commentCount}`"
        @click="toggleComments"
      >
        <span class="text-base leading-none">💬</span>
        <span data-test="comment-count">{{ num(commentCount) }}</span>
        <span class="hidden sm:inline">{{ t('home.post.comments') }}</span>
      </button>

      <button
        type="button"
        data-test="share"
        class="ml-auto rounded-lg px-3 py-1.5 text-slate-500 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-emerald-400"
        @click="share"
      >
        {{ t('home.post.share') }}
      </button>
    </footer>

    <div
      v-if="mine && !editing"
      data-test="post-owner"
      class="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 px-3 text-xs font-medium text-slate-500"
    >
      <template v-if="confirmingDelete">
        <span class="text-slate-700">{{ t('home.post.confirmDelete') }}</span>
        <button
          type="button"
          data-test="post-delete-confirm"
          :disabled="busy"
          class="text-rose-600 hover:underline"
          @click="remove"
        >
          {{ t('home.post.delete') }}
        </button>
        <button type="button" class="hover:underline" @click="confirmingDelete = false">
          {{ t('home.post.cancel') }}
        </button>
      </template>
      <template v-else>
        <button type="button" data-test="post-edit" class="hover:text-emerald-700" @click="startEdit">
          {{ t('home.post.edit') }}
        </button>
        <button
          type="button"
          data-test="post-delete"
          class="hover:text-rose-600"
          @click="confirmingDelete = true"
        >
          {{ t('home.post.delete') }}
        </button>
      </template>
    </div>

    <section v-if="commentsOpen" :id="panelId" data-test="comments" class="mt-3 space-y-3">
      <ul class="space-y-3">
        <CommentThread
          v-for="thread in threads"
          :key="thread.root.key"
          :post-id="post.id"
          :thread="thread"
        />
      </ul>

      <p v-if="commentCount === 0" class="text-sm text-slate-500">
        {{ t('home.post.noComments') }}
      </p>

      <form class="flex gap-2" @submit.prevent="send">
        <input
          ref="input"
          v-model="draft"
          type="text"
          data-test="comment-input"
          :maxlength="COMMENT_MAX_LENGTH"
          :placeholder="t('home.post.commentPlaceholder')"
          :aria-label="t('home.post.commentPlaceholder')"
          class="min-w-0 flex-1 rounded-xl bg-slate-100 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-400"
        />
        <button
          type="submit"
          data-test="comment-send"
          :disabled="!canSend"
          class="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          {{ t('home.post.send') }}
        </button>
      </form>
    </section>
  </article>
</template>
