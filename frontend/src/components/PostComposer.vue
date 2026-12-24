<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { useLocalized } from '@/composables/useLocalized'
import { animalCategories, type AnimalCategory, type CategoryFilter } from '@/config/animal-categories'
import { ApiError } from '@/services/api'
import { useFeedStore, uuid } from '@/stores/feed'
import { useSessionStore } from '@/stores/session'
import { useToastsStore } from '@/stores/toasts'
import type { TopicKey } from '@/types/demo'

const props = defineProps<{
  /** The section the visitor is looking at: a new post goes there by default. */
  section: CategoryFilter
}>()

const POST_MAX_LENGTH = 2000
const topics: TopicKey[] = ['stories', 'questions', 'tips', 'meetups']

const { t } = useI18n()
const { tr } = useLocalized()
const feed = useFeedStore()
const session = useSessionStore()
const toasts = useToastsStore()

const body = ref('')
const category = ref<AnimalCategory>(props.section === 'all' ? 'dogs' : props.section)
const topic = ref<TopicKey>('stories')
const sending = ref(false)
// One id per post being written: pressing "publish" again after a failure repeats the same attempt.
let attempt = uuid()

watch(
  () => props.section,
  (section) => {
    if (section !== 'all') category.value = section
  },
)

const canSend = computed(() => body.value.trim() !== '' && !sending.value)

const publish = async () => {
  if (!canSend.value) return
  sending.value = true
  try {
    await feed.createPost({ body: body.value.trim(), category: category.value, topic: topic.value }, attempt)
    body.value = ''
    attempt = uuid()
    toasts.show('home.composer.published', 'success')
  } catch (error) {
    // The text stays in the field.
    const kind = error instanceof ApiError ? error.kind : 'server'
    toasts.show(kind === 'network' ? 'errors.network' : kind === 'rateLimit' ? 'errors.rateLimit' : 'errors.post')
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <form
    id="composer"
    data-test="composer"
    class="scroll-mt-32 rounded-2xl border border-slate-200 bg-white p-4"
    @submit.prevent="publish"
  >
    <div class="flex gap-3">
      <div
        class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-200 text-sm font-semibold text-slate-600"
      >
        {{ session.user ? tr(session.user.initials) : t('home.composer.you') }}
      </div>
      <textarea
        v-model="body"
        data-test="composer-input"
        rows="1"
        :maxlength="POST_MAX_LENGTH"
        :placeholder="t('home.composer.placeholder')"
        :aria-label="t('home.composer.label')"
        class="field-sizing-content max-h-60 min-h-10 w-full resize-none rounded-xl bg-slate-100 px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-400"
      />
    </div>
    <div class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-slate-600">
      <select
        v-model="category"
        data-test="composer-category"
        :aria-label="t('home.composer.category')"
        class="rounded-lg border border-slate-300 bg-white px-2 py-1.5"
      >
        <option v-for="item in animalCategories" :key="item.key" :value="item.key">
          {{ item.emoji }} {{ t(`categories.${item.key}`) }}
        </option>
      </select>
      <select
        v-model="topic"
        data-test="composer-topic"
        :aria-label="t('home.composer.topic')"
        class="rounded-lg border border-slate-300 bg-white px-2 py-1.5"
      >
        <option v-for="item in topics" :key="item" :value="item">{{ t(`home.topics.${item}`) }}</option>
      </select>
      <button
        type="submit"
        data-test="composer-send"
        :disabled="!canSend"
        class="ml-auto rounded-lg bg-emerald-600 px-4 py-1.5 font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
      >
        {{ t('home.composer.publish') }}
      </button>
    </div>
  </form>
</template>
