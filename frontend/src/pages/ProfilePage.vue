<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'

import PostCard from '@/components/PostCard.vue'
import { useLocalized } from '@/composables/useLocalized'
import { numberLocales, type Locale } from '@/i18n'
import { api, ApiError } from '@/services/api'
import { useFeedStore } from '@/stores/feed'
import { useSessionStore } from '@/stores/session'
import { useToastsStore } from '@/stores/toasts'
import type { ApiPost, ApiProfile } from '@/types/api'

const props = defineProps<{ username: string }>()

const { t, locale } = useI18n()
const { tr, num } = useLocalized()
const feed = useFeedStore()
const session = useSessionStore()
const toasts = useToastsStore()
const router = useRouter()

const profile = ref<ApiProfile | null>(null)
const state = ref<'loading' | 'ready' | 'notFound' | 'error'>('loading')

const load = async () => {
  state.value = 'loading'
  try {
    profile.value = await feed.loadProfile(props.username)
    state.value = 'ready'
  } catch (error) {
    state.value = error instanceof ApiError && error.kind === 'notFound' ? 'notFound' : 'error'
  }
}

onMounted(() => {
  void feed.start()
  void load()
})
watch(() => props.username, load)
// Signing in or out changes whether this is "my" page.
watch(
  () => session.user?.id,
  (id, previous) => {
    if (previous !== undefined && id !== previous) void load()
  },
)

const logout = async () => {
  await session.logout()
  toasts.show('auth.loggedOut', 'success')
  await router.push({ name: 'home' })
}

// The posts are read from the shared store, so likes and comments on them update live here too.
const posts = computed(() =>
  (profile.value?.posts ?? [])
    .map((post) => feed.posts.get(post.id))
    .filter((post): post is ApiPost => !!post),
)

// Someone renamed themselves while this page is open.
watch(
  () => feed.updatedUser,
  (user) => {
    if (user && profile.value?.id === user.id) Object.assign(profile.value, user)
  },
)

const joined = computed(() =>
  profile.value
    ? new Date(profile.value.joined_at).toLocaleDateString(numberLocales[locale.value as Locale], {
        year: 'numeric',
        month: 'long',
      })
    : '',
)

// Editing one's own profile
const editing = ref(false)
const saving = ref(false)
const form = reactive({ name: '', city: '', bio: '' })
const errors = ref<Record<string, string[]>>({})

const startEdit = () => {
  if (!profile.value) return
  form.name = tr(profile.value.name)
  form.city = profile.value.city ? tr(profile.value.city) : ''
  form.bio = profile.value.bio ? tr(profile.value.bio) : ''
  errors.value = {}
  editing.value = true
}

const save = async () => {
  if (!profile.value || saving.value) return
  saving.value = true
  errors.value = {}
  try {
    const user = await api.updateMe({ ...form })
    session.setUser(user)
    // A registered person's address contains their name only at sign-up; it does not change here.
    Object.assign(profile.value, user, {
      city: form.city.trim() || null,
      bio: form.bio.trim() || null,
    })
    editing.value = false
    toasts.show('profile.saved', 'success')
  } catch (error) {
    if (error instanceof ApiError && error.kind === 'validation') errors.value = error.fields
    else toasts.show(error instanceof ApiError && error.kind === 'network' ? 'errors.network' : 'errors.profile')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-3xl space-y-6">
    <RouterLink
      :to="{ name: 'home' }"
      class="inline-block text-sm font-medium text-emerald-700 hover:underline"
    >
      {{ t('profile.back') }}
    </RouterLink>

    <p v-if="state === 'loading'" data-test="profile-loading" class="py-16 text-center text-slate-500">
      {{ t('feed.loading') }}
    </p>

    <div
      v-else-if="state === 'notFound'"
      data-test="profile-not-found"
      class="rounded-2xl border border-slate-200 bg-white p-12 text-center"
    >
      <div class="text-5xl">🐾</div>
      <h1 class="mt-3 text-xl font-bold">{{ t('profile.notFound') }}</h1>
    </div>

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

    <template v-else-if="profile">
      <section data-test="profile" class="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
        <div class="flex flex-wrap items-start gap-5">
          <div
            class="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-2xl font-bold text-white"
          >
            {{ tr(profile.initials) }}
          </div>

          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <h1 data-test="profile-name" class="text-2xl font-bold break-words">
                {{ tr(profile.name) }}
              </h1>
              <span
                v-if="profile.is_guest"
                class="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600"
              >
                {{ t('profile.guestBadge') }}
              </span>
            </div>
            <p class="text-sm text-slate-500">@{{ profile.username }}</p>
            <p class="mt-1 text-sm text-slate-500">
              <template v-if="profile.city">📍 {{ tr(profile.city) }} · </template>
              {{ t('profile.joined', { date: joined }) }}
            </p>
            <p data-test="profile-bio" class="mt-3 break-words whitespace-pre-line text-slate-800">
              {{ profile.bio ? tr(profile.bio) : t('profile.noBio') }}
            </p>
          </div>

          <button
            v-if="profile.is_me && !editing"
            type="button"
            data-test="profile-edit"
            class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-100"
            @click="startEdit"
          >
            {{ t('profile.edit') }}
          </button>
          <button
            v-if="profile.is_me && !profile.is_guest && !editing"
            type="button"
            data-test="profile-logout"
            class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-100"
            @click="logout"
          >
            {{ t('auth.logout') }}
          </button>
        </div>

        <p
          v-if="profile.is_me && profile.is_guest && !editing"
          class="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900"
        >
          {{ t('profile.guestNote') }}
          <RouterLink :to="{ name: 'register' }" class="font-medium underline">
            {{ t('auth.register') }}
          </RouterLink>
        </p>

        <form
          v-if="editing"
          data-test="profile-form"
          class="mt-6 space-y-4 border-t border-slate-100 pt-6"
          @submit.prevent="save"
        >
          <label class="block text-sm font-medium">
            {{ t('profile.name') }}
            <input
              v-model="form.name"
              data-test="profile-name-input"
              type="text"
              maxlength="40"
              required
              class="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-normal outline-none focus:ring-2 focus:ring-emerald-400"
            />
            <span v-if="errors.name" data-test="field-error" class="mt-1 block text-xs text-rose-600">
              {{ t('auth.nameRule') }}
            </span>
          </label>
          <label class="block text-sm font-medium">
            {{ t('profile.city') }}
            <input
              v-model="form.city"
              type="text"
              maxlength="60"
              class="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-normal outline-none focus:ring-2 focus:ring-emerald-400"
            />
            <span v-if="errors.city" class="mt-1 block text-xs text-rose-600">{{ errors.city[0] }}</span>
          </label>
          <label class="block text-sm font-medium">
            {{ t('profile.bio') }}
            <textarea
              v-model="form.bio"
              data-test="profile-bio-input"
              rows="3"
              maxlength="300"
              class="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-normal outline-none focus:ring-2 focus:ring-emerald-400"
            />
            <span v-if="errors.bio" class="mt-1 block text-xs text-rose-600">{{ errors.bio[0] }}</span>
          </label>
          <div class="flex gap-2">
            <button
              type="submit"
              :disabled="saving"
              class="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:bg-slate-300"
            >
              {{ t('profile.save') }}
            </button>
            <button
              type="button"
              class="rounded-xl px-3 py-2 text-sm font-medium text-slate-500 hover:bg-slate-100"
              @click="editing = false"
            >
              {{ t('home.post.cancel') }}
            </button>
          </div>
        </form>

        <dl class="mt-6 grid grid-cols-3 gap-3 border-t border-slate-100 pt-6 text-center">
          <div v-for="key in ['posts', 'comments', 'likes_received'] as const" :key="key">
            <dd class="text-xl font-bold">{{ num(profile.stats[key]) }}</dd>
            <dt class="text-xs text-slate-500">{{ t(`profile.stats.${key}`) }}</dt>
          </div>
        </dl>
      </section>

      <section v-if="profile.pets.length > 0">
        <h2 class="text-lg font-bold">{{ t('profile.pets') }}</h2>
        <ul class="mt-3 grid gap-3 sm:grid-cols-2">
          <li
            v-for="pet in profile.pets"
            :key="tr(pet.name)"
            class="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4"
          >
            <span class="text-3xl">{{ pet.emoji }}</span>
            <span class="font-medium">{{ tr(pet.name) }}</span>
          </li>
        </ul>
      </section>

      <section>
        <h2 class="text-lg font-bold">{{ t('profile.posts') }}</h2>
        <div class="mt-3 space-y-4">
          <PostCard v-for="post in posts" :key="post.id" :post="post" />
          <p
            v-if="posts.length === 0"
            class="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500"
          >
            {{ t('profile.noPosts') }}
          </p>
        </div>
      </section>
    </template>
  </div>
</template>
