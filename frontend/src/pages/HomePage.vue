<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRoute, useRouter } from 'vue-router'

import AdSlot from '@/components/AdSlot.vue'
import CategoryBar from '@/components/CategoryBar.vue'
import PostCard from '@/components/PostCard.vue'
import PostComposer from '@/components/PostComposer.vue'
import { useLocalized } from '@/composables/useLocalized'
import { useSoon } from '@/composables/useSoon'
import {
  categoryEmoji,
  isAnimalCategory,
  type AnimalCategory,
  type CategoryFilter,
} from '@/config/animal-categories'
import {
  demoAds,
  demoCities,
  demoClinics,
  demoEvents,
  demoGroups,
  demoOwners,
  demoStats,
} from '@/mocks/demo-data'
import { useFeedStore } from '@/stores/feed'
import type { CityKey, TopicKey } from '@/types/demo'

const { t } = useI18n()
const { tr, num } = useLocalized()
// Booking and maps are later stages of the plan: their buttons say so.
const soon = useSoon()

// Posts come from the server and stay current through the live connection.
const feed = useFeedStore()
onMounted(() => feed.start())

// Раздел животных. Хранится в адресе (?animal=cats), чтобы ссылкой можно было поделиться
// и работала кнопка «Назад».
const route = useRoute()
const router = useRouter()

const activeCategory = computed<CategoryFilter>({
  get: () => (isAnimalCategory(route.query.animal) ? route.query.animal : 'all'),
  set: (category) => {
    const query = { ...route.query }
    if (category === 'all') delete query.animal
    else query.animal = category
    void router.push({ query })
  },
})

/** Общие записи (category 'all') видны в любом разделе. */
const inCategory = (category: CategoryFilter) =>
  activeCategory.value === 'all' || category === 'all' || category === activeCategory.value

const visibleGroups = computed(() => demoGroups.filter((group) => inCategory(group.category)))
const visibleOwners = computed(() => demoOwners.filter((owner) => inCategory(owner.category)))
const visibleEvents = computed(() => demoEvents.filter((event) => inCategory(event.category)))

// Лента
const topics = ['all', 'stories', 'questions', 'tips', 'meetups'] as const
const activeTopic = ref<'all' | TopicKey>('all')

const visiblePosts = computed(() =>
  feed.feed.filter(
    (post) =>
      inCategory(post.category) &&
      (activeTopic.value === 'all' || post.topic === activeTopic.value),
  ),
)

// Знакомства
const requested = reactive(new Set<number>())

// Клиники
const cityKeys = Object.keys(demoCities) as CityKey[]
const activeCity = ref<'all' | CityKey>('all')
const clinicQuery = ref('')

const visibleClinics = computed(() => {
  const needle = clinicQuery.value.trim().toLowerCase()

  return demoClinics.filter((clinic) => {
    const matchesCategory =
      activeCategory.value === 'all' ||
      clinic.animals.includes(activeCategory.value as AnimalCategory)
    const matchesCity = activeCity.value === 'all' || clinic.city === activeCity.value
    const matchesQuery =
      needle === '' ||
      [clinic.name, clinic.address, ...clinic.services].some((field) =>
        tr(field).toLowerCase().includes(needle),
      )

    return matchesCategory && matchesCity && matchesQuery
  })
})
</script>

<template>
  <div class="space-y-10">
    <!-- Hero -->
    <section
      class="rounded-3xl bg-gradient-to-br from-emerald-600 to-teal-700 px-6 py-10 text-white sm:px-12"
    >
      <h1 class="max-w-2xl text-3xl font-bold sm:text-4xl">
        {{ t('home.hero.title') }}
      </h1>
      <p class="mt-3 max-w-xl text-emerald-50">
        {{ t('home.hero.text') }}
      </p>
      <div class="mt-6 flex flex-wrap gap-3">
        <RouterLink
          :to="{ name: 'register' }"
          data-test="hero-join"
          class="rounded-xl bg-amber-400 px-5 py-3 font-semibold text-slate-900 hover:bg-amber-300"
        >
          {{ t('home.hero.join') }}
        </RouterLink>
        <a
          href="#clinics"
          class="rounded-xl border border-white/60 px-5 py-3 font-semibold hover:bg-white/10"
        >
          {{ t('home.hero.findClinic') }}
        </a>
      </div>

      <dl class="mt-8 grid grid-cols-2 gap-6 sm:grid-cols-4">
        <div v-for="stat in demoStats" :key="stat.key">
          <dd class="text-2xl font-bold">{{ num(stat.value) }}</dd>
          <dt class="text-sm text-emerald-100">{{ t(`home.stats.${stat.key}`) }}</dt>
        </div>
      </dl>
    </section>

    <!-- Sticky here, not inside CategoryBar: an element only sticks within its parent. -->
    <div
      class="sticky top-[57px] z-[5] -mx-4 space-y-2 border-b border-slate-200 bg-slate-50/95 px-4 py-3 backdrop-blur"
    >
      <CategoryBar v-model="activeCategory" />
      <p
        v-if="activeCategory !== 'all'"
        data-test="category-notice"
        class="flex flex-wrap items-center gap-2 text-sm text-slate-600"
      >
        {{ t('categories.showing') }}
        <b class="text-slate-900">
          {{ categoryEmoji[activeCategory] }} {{ t(`categories.${activeCategory}`) }}
        </b>
        <button
          type="button"
          class="rounded-full border border-slate-300 bg-white px-2.5 py-0.5 text-xs font-medium hover:bg-slate-100"
          @click="activeCategory = 'all'"
        >
          ✕ {{ t('categories.reset') }}
        </button>
      </p>
    </div>

    <!-- Community: groups · feed · people -->
    <div class="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[220px_minmax(0,1fr)_280px]">
      <!-- Groups -->
      <aside id="groups" class="order-2 scroll-mt-32 lg:order-none">
        <h2 class="text-sm font-semibold tracking-wide text-slate-500 uppercase">
          {{ t('home.groups.title') }}
        </h2>
        <ul class="mt-3 space-y-1">
          <li v-for="group in visibleGroups" :key="group.id" data-test="group">
            <a
              href="#feed"
              class="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-white hover:shadow-sm"
            >
              <span class="text-xl">{{ group.emoji }}</span>
              <span class="min-w-0">
                <span class="block truncate text-sm font-medium">{{ tr(group.name) }}</span>
                <span class="block text-xs text-slate-500">
                  {{ t('home.groups.members', { count: num(group.members) }) }}
                </span>
              </span>
            </a>
          </li>
        </ul>
        <p v-if="visibleGroups.length === 0" class="mt-3 text-sm text-slate-500">
          {{ t('home.groups.empty') }}
        </p>
      </aside>

      <!-- Feed -->
      <section id="feed" class="order-1 scroll-mt-32 space-y-4 lg:order-none">
        <PostComposer :section="activeCategory" />

        <div class="flex flex-wrap gap-2">
          <button
            v-for="topic in topics"
            :key="topic"
            type="button"
            class="rounded-full px-3 py-1 text-sm font-medium"
            :class="
              activeTopic === topic
                ? 'bg-emerald-600 text-white'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
            "
            @click="activeTopic = topic"
          >
            {{ t(`home.topics.${topic}`) }}
          </button>
        </div>

        <template v-for="(post, index) in visiblePosts" :key="post.id">
          <PostCard :post="post" />

          <AdSlot v-if="index === 1" :ad="demoAds.feed" layout="banner" />
        </template>

        <p
          v-if="feed.status === 'loading' || feed.status === 'idle'"
          data-test="posts-loading"
          class="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500"
        >
          {{ t('feed.loading') }}
        </p>
        <div
          v-else-if="feed.status === 'error'"
          data-test="posts-error"
          role="alert"
          class="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center text-rose-800"
        >
          <p>{{ t('feed.error') }}</p>
          <button
            type="button"
            class="mt-3 rounded-lg bg-rose-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-rose-700"
            @click="feed.load()"
          >
            {{ t('feed.retry') }}
          </button>
        </div>
        <p
          v-else-if="visiblePosts.length === 0"
          data-test="posts-empty"
          class="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500"
        >
          {{ t('home.post.empty') }}
        </p>
      </section>

      <!-- People, events, ad -->
      <aside class="order-3 space-y-6 lg:order-none">
        <AdSlot :ad="demoAds.sidebar" />

        <section id="people" class="scroll-mt-32 rounded-2xl border border-slate-200 bg-white p-4">
          <h2 class="font-semibold">{{ t('home.people.title') }}</h2>
          <ul class="mt-3 space-y-4">
            <li v-for="owner in visibleOwners" :key="owner.id" data-test="owner" class="flex gap-3">
              <div
                class="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sm font-semibold text-sky-800"
              >
                {{ tr(owner.initials) }}
                <span class="absolute -right-1 -bottom-1 text-base">{{ owner.petEmoji }}</span>
              </div>
              <div class="min-w-0 flex-1">
                <RouterLink
                  :to="{ name: 'profile', params: { username: owner.username } }"
                  class="text-sm font-semibold hover:underline"
                >
                  {{ tr(owner.name) }}
                </RouterLink>
                <div class="text-xs text-slate-500">{{ tr(owner.pet) }} · {{ tr(owner.district) }}</div>
                <div class="mt-0.5 text-xs text-slate-600">{{ tr(owner.interest) }}</div>
                <button
                  type="button"
                  data-test="connect"
                  class="mt-2 rounded-lg px-2.5 py-1 text-xs font-medium"
                  :class="
                    requested.has(owner.id)
                      ? 'bg-slate-100 text-slate-500'
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  "
                  @click="requested.add(owner.id)"
                >
                  {{
                    requested.has(owner.id) ? t('home.people.requested') : t('home.people.connect')
                  }}
                </button>
              </div>
            </li>
          </ul>
          <p v-if="visibleOwners.length === 0" class="mt-3 text-sm text-slate-500">
            {{ t('home.people.empty') }}
          </p>
        </section>

        <section class="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 class="font-semibold">{{ t('home.events.title') }}</h2>
          <ul class="mt-3 space-y-3">
            <li v-for="event in visibleEvents" :key="event.id" class="flex gap-3">
              <div
                class="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-violet-100 text-violet-900"
              >
                <span class="text-base leading-none font-bold">{{ event.day }}</span>
                <span class="text-[10px] uppercase">{{ tr(event.month) }}</span>
              </div>
              <div class="min-w-0">
                <div class="text-sm font-medium">{{ tr(event.title) }}</div>
                <div class="text-xs text-slate-500">{{ tr(event.place) }}</div>
                <div class="text-xs text-slate-500">{{ t('home.events.going', { count: event.going }) }}</div>
              </div>
            </li>
          </ul>
          <p v-if="visibleEvents.length === 0" class="mt-3 text-sm text-slate-500">
            {{ t('home.events.empty') }}
          </p>
        </section>
      </aside>
    </div>

    <AdSlot :ad="demoAds.banner" layout="banner" />

    <!-- Clinics -->
    <section id="clinics" class="scroll-mt-32">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <h2 class="text-2xl font-bold">{{ t('home.clinics.title') }}</h2>
        <div class="flex flex-wrap gap-2">
          <input
            v-model="clinicQuery"
            type="search"
            :placeholder="t('home.clinics.searchPlaceholder')"
            :aria-label="t('home.clinics.searchLabel')"
            class="w-64 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-emerald-400"
          />
          <select
            v-model="activeCity"
            :aria-label="t('home.clinics.cityLabel')"
            class="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
          >
            <option value="all">{{ t('home.clinics.allCities') }}</option>
            <option v-for="city in cityKeys" :key="city" :value="city">
              {{ tr(demoCities[city]) }}
            </option>
          </select>
        </div>
      </div>

      <ul class="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <li
          v-for="clinic in visibleClinics"
          :key="clinic.id"
          data-test="clinic"
          class="relative rounded-2xl border bg-white p-5 transition hover:shadow-md"
          :class="clinic.sponsored ? 'border-amber-300' : 'border-slate-200'"
        >
          <span
            v-if="clinic.sponsored"
            class="absolute top-2 right-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-amber-800 uppercase"
          >
            {{ t('ad.label') }}
          </span>
          <div class="flex gap-4">
            <div
              class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-2xl"
            >
              🏥
            </div>
            <div class="min-w-0">
              <h3 class="font-semibold">{{ tr(clinic.name) }}</h3>
              <p class="text-sm text-slate-500">📍 {{ tr(demoCities[clinic.city]) }}, {{ tr(clinic.address) }}</p>
            </div>
          </div>
          <div class="mt-3 flex items-center gap-3 text-sm">
            <span class="font-semibold">★ {{ clinic.rating.toFixed(1) }}</span>
            <span class="text-slate-500">{{ t('home.clinics.reviews', { count: clinic.reviews }) }}</span>
            <span
              class="ml-auto text-xs font-medium"
              :class="clinic.openNow ? 'text-emerald-700' : 'text-slate-400'"
            >
              {{ clinic.openNow ? t('home.clinics.open') : t('home.clinics.closed') }} ·
              {{ tr(clinic.hours) }}
            </span>
          </div>
          <ul class="mt-3 flex flex-wrap gap-1.5">
            <li
              v-for="service in clinic.services"
              :key="service.en"
              class="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600"
            >
              {{ tr(service) }}
            </li>
          </ul>
          <p class="mt-3 text-sm text-slate-600">
            {{ t('home.clinics.treats') }}:
            <span
              v-for="animal in clinic.animals"
              :key="animal"
              :title="t(`categories.${animal}`)"
              class="ml-1 text-base"
            >
              {{ categoryEmoji[animal] }}
            </span>
          </p>
          <div class="mt-4 flex gap-2">
            <button
              type="button"
              class="flex-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700"
              @click="soon"
            >
              {{ t('home.clinics.book') }}
            </button>
            <button
              type="button"
              class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-100"
              @click="soon"
            >
              {{ t('home.clinics.onMap') }}
            </button>
          </div>
        </li>
      </ul>
      <p v-if="visibleClinics.length === 0" class="mt-6 text-center text-slate-500">
        {{ t('home.clinics.empty') }}
      </p>
    </section>
  </div>
</template>
