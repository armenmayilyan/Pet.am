<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'

import type { ViewComment } from '@/types/comments'

defineProps<{
  comment: ViewComment
  /** A reply inside a thread: drawn slightly smaller. */
  nested?: boolean
}>()

const emit = defineEmits<{ reply: []; remove: []; retry: [] }>()

const { t } = useI18n()
</script>

<template>
  <div
    class="flex gap-2.5"
    :class="comment.pending?.status === 'sending' ? 'opacity-60' : ''"
    :data-test="comment.mine ? 'own-comment' : 'comment'"
    :data-status="comment.pending?.status ?? 'saved'"
  >
    <component
      :is="comment.username ? RouterLink : 'div'"
      :to="comment.username ? { name: 'profile', params: { username: comment.username } } : undefined"
      class="flex shrink-0 items-center justify-center rounded-full font-semibold"
      :class="[
        nested ? 'h-7 w-7 text-[10px]' : 'h-8 w-8 text-xs',
        comment.mine ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700',
      ]"
      :aria-label="comment.author"
    >
      {{ comment.initials }}
    </component>

    <div class="min-w-0 flex-1">
      <div class="rounded-2xl px-3 py-2" :class="comment.mine ? 'bg-emerald-50' : 'bg-slate-100'">
        <div class="flex flex-wrap items-baseline gap-x-2">
          <component
            :is="comment.username ? RouterLink : 'span'"
            :to="
              comment.username ? { name: 'profile', params: { username: comment.username } } : undefined
            "
            data-test="comment-author"
            class="text-sm font-semibold hover:underline"
          >
            {{ comment.author }}
          </component>
          <span class="text-xs text-slate-400">{{ comment.time }}</span>
        </div>
        <p class="text-sm break-words whitespace-pre-line text-slate-800">
          <span v-if="comment.mention" data-test="mention" class="font-medium text-emerald-700">
            @{{ comment.mention }}
          </span>
          {{ comment.text }}
        </p>
      </div>

      <div
        v-if="comment.pending?.status === 'failed'"
        class="mt-1 flex flex-wrap gap-x-4 px-3 text-xs font-medium"
        role="alert"
      >
        <span class="text-rose-600">{{ t('home.post.failed') }}</span>
        <button
          type="button"
          data-test="comment-retry"
          class="text-emerald-700 hover:underline"
          @click="emit('retry')"
        >
          {{ t('home.post.retry') }}
        </button>
        <button
          type="button"
          data-test="comment-delete"
          class="text-slate-500 hover:text-rose-600"
          @click="emit('remove')"
        >
          {{ t('home.post.delete') }}
        </button>
      </div>
      <div v-else-if="comment.pending" class="mt-1 px-3 text-xs text-slate-400">
        {{ t('home.post.sending') }}
      </div>
      <div v-else class="mt-1 flex gap-4 px-3 text-xs font-medium text-slate-500">
        <button
          type="button"
          data-test="reply"
          class="rounded hover:text-emerald-700 focus-visible:outline-2 focus-visible:outline-emerald-400"
          @click="emit('reply')"
        >
          {{ t('home.post.reply') }}
        </button>
        <button
          v-if="comment.mine"
          type="button"
          data-test="comment-delete"
          class="rounded hover:text-rose-600 focus-visible:outline-2 focus-visible:outline-rose-400"
          @click="emit('remove')"
        >
          {{ t('home.post.delete') }}
        </button>
      </div>
    </div>
  </div>
</template>
