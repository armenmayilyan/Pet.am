<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import CommentBubble from '@/components/CommentBubble.vue'
import { COMMENT_MAX_LENGTH, useFeedStore } from '@/stores/feed'
import type { ViewComment, ViewThread } from '@/types/comments'

const props = defineProps<{
  postId: number
  thread: ViewThread
}>()

const { t } = useI18n()
const feed = useFeedStore()

// Replies start collapsed, so a long discussion does not push the other comments away.
const expanded = ref(false)
const repliesId = computed(() => `post-${props.postId}-${props.thread.root.key}-replies`)

// The visitor's own reply must be visible even if the thread was collapsed meanwhile.
watch(
  () => props.thread.replies.filter((reply) => reply.pending).length,
  (count) => {
    if (count > 0) expanded.value = true
  },
)

// Reply form. One per thread: answering a reply posts into the same thread.
const replyTarget = ref<ViewComment | null>(null)
const draft = ref('')
const input = useTemplateRef<HTMLInputElement>('input')
const canSend = computed(() => draft.value.trim() !== '')

const startReply = async (target: ViewComment) => {
  replyTarget.value = target
  expanded.value = true
  await nextTick()
  input.value?.focus()
}

const cancelReply = () => {
  replyTarget.value = null
  draft.value = ''
}

const send = () => {
  const target = replyTarget.value?.comment
  if (!target || !feed.addComment(props.postId, draft.value, target)) return

  expanded.value = true
  cancelReply()
}

const remove = (comment: ViewComment) => {
  if (comment.pending) feed.discardComment(comment.pending.clientId)
  else if (comment.comment) void feed.deleteComment(comment.comment)
}

const retry = (comment: ViewComment) => {
  if (comment.pending) feed.retryComment(comment.pending.clientId)
}
</script>

<template>
  <li data-test="thread">
    <CommentBubble
      :comment="thread.root"
      @reply="startReply(thread.root)"
      @remove="remove(thread.root)"
      @retry="retry(thread.root)"
    />

    <div
      v-if="thread.replies.length > 0 || replyTarget"
      class="mt-2 ml-4 space-y-2 border-l-2 border-slate-200 pl-4 sm:ml-10"
    >
      <button
        v-if="thread.replies.length > 0"
        type="button"
        data-test="replies-toggle"
        class="flex items-center gap-1.5 rounded text-xs font-semibold text-emerald-700 hover:text-emerald-900 focus-visible:outline-2 focus-visible:outline-emerald-400"
        :aria-expanded="expanded"
        :aria-controls="repliesId"
        @click="expanded = !expanded"
      >
        <span class="inline-block transition-transform" :class="expanded ? 'rotate-90' : ''">▸</span>
        {{
          expanded
            ? t('home.post.hideReplies', { count: thread.replies.length })
            : t('home.post.showReplies', { count: thread.replies.length })
        }}
      </button>

      <ul v-show="expanded" :id="repliesId" data-test="replies" class="space-y-2">
        <li v-for="reply in thread.replies" :key="reply.key" data-test="reply-item">
          <CommentBubble
            :comment="reply"
            nested
            @reply="startReply(reply)"
            @remove="remove(reply)"
            @retry="retry(reply)"
          />
        </li>
      </ul>

      <form
        v-if="replyTarget"
        data-test="reply-form"
        class="space-y-1.5"
        @submit.prevent="send"
        @keydown.esc="cancelReply"
      >
        <p class="text-xs text-slate-500">
          {{ t('home.post.replyingTo', { name: replyTarget.author }) }}
        </p>
        <div class="flex flex-wrap gap-2">
          <input
            ref="input"
            v-model="draft"
            type="text"
            data-test="reply-input"
            :maxlength="COMMENT_MAX_LENGTH"
            :placeholder="t('home.post.replyPlaceholder')"
            :aria-label="t('home.post.replyingTo', { name: replyTarget.author })"
            class="min-w-0 flex-1 basis-full rounded-xl bg-slate-100 px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-emerald-400 sm:basis-0"
          />
          <button
            type="submit"
            data-test="reply-send"
            :disabled="!canSend"
            class="rounded-xl bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {{ t('home.post.send') }}
          </button>
          <button
            type="button"
            data-test="reply-cancel"
            class="rounded-xl px-2 py-1.5 text-sm font-medium text-slate-500 hover:bg-slate-100"
            @click="cancelReply"
          >
            {{ t('home.post.cancel') }}
          </button>
        </div>
      </form>
    </div>
  </li>
</template>
