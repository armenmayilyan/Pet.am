<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'

import PostCard from '@/components/PostCard.vue'
import { ApiError } from '@/services/api'
import { useFeedStore } from '@/stores/feed'

const props = defineProps<{ id: string }>()

const { t } = useI18n()
const feed = useFeedStore()

const state = ref<'loading' | 'ready' | 'notFound' | 'error'>('loading')
const postId = computed(() => Number(props.id))
// Read from the shared store: likes, comments and deletion reach this page live.
const post = computed(() => feed.posts.get(postId.value))

const load = async () => {
  if (!Number.isInteger(postId.value) || postId.value < 1) {
    state.value = 'notFound'
    return
  }
  state.value = post.value ? 'ready' : 'loading'
  try {
    await feed.loadPost(postId.value)
    state.value = 'ready'
  } catch (error) {
    state.value = error instanceof ApiError && error.kind === 'notFound' ? 'notFound' : 'error'
  }
}

onMounted(() => {
  void feed.start()
  void load()
})
watch(postId, load)
</script>

<template>
  <div class="mx-auto max-w-2xl space-y-6">
    <RouterLink
      :to="{ name: 'home' }"
      class="inline-block text-sm font-medium text-emerald-700 hover:underline"
    >
      {{ t('profile.back') }}
    </RouterLink>

    <PostCard v-if="post" :post="post" expanded />

    <p v-else-if="state === 'loading'" class="py-16 text-center text-slate-500">
      {{ t('feed.loading') }}
    </p>

    <div
      v-else-if="state === 'error'"
      role="alert"
      class="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center text-rose-800"
    >
      <p>{{ t('errors.generic') }}</p>
      <button
        type="button"
        class="mt-3 rounded-lg bg-rose-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-rose-700"
        @click="load"
      >
        {{ t('feed.retry') }}
      </button>
    </div>

    <div
      v-else
      data-test="post-not-found"
      class="rounded-2xl border border-slate-200 bg-white p-12 text-center"
    >
      <div class="text-5xl">🐾</div>
      <h1 class="mt-3 text-xl font-bold">{{ t('home.post.notFound') }}</h1>
    </div>
  </div>
</template>
