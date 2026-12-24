<script setup lang="ts">
import { computed, reactive, ref } from 'vue'

import AdSlot from '@/components/AdSlot.vue'
import {
  demoAds,
  demoClinics,
  demoEvents,
  demoGroups,
  demoOwners,
  demoPosts,
  demoStats,
} from '@/mocks/demo-data'

// Лента
const topics = ['Все', 'Истории', 'Вопросы', 'Советы', 'Встречи'] as const
const activeTopic = ref<(typeof topics)[number]>('Все')
const liked = reactive(new Set<number>())

const visiblePosts = computed(() =>
  demoPosts.filter((post) => activeTopic.value === 'Все' || post.topic === activeTopic.value),
)

const toggleLike = (id: number) => {
  if (!liked.delete(id)) liked.add(id)
}

const topicClass: Record<string, string> = {
  Истории: 'bg-emerald-100 text-emerald-800',
  Вопросы: 'bg-amber-100 text-amber-800',
  Советы: 'bg-sky-100 text-sky-800',
  Встречи: 'bg-violet-100 text-violet-800',
}

// Знакомства
const requested = reactive(new Set<number>())

// Клиники
const cities = ['Все города', ...new Set(demoClinics.map((clinic) => clinic.city))]
const activeCity = ref('Все города')
const clinicQuery = ref('')

const visibleClinics = computed(() => {
  const needle = clinicQuery.value.trim().toLowerCase()

  return demoClinics.filter((clinic) => {
    const matchesCity = activeCity.value === 'Все города' || clinic.city === activeCity.value
    const matchesQuery =
      needle === '' ||
      [clinic.name, clinic.address, ...clinic.services].some((field) =>
        field.toLowerCase().includes(needle),
      )

    return matchesCity && matchesQuery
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
        Сообщество владельцев животных в Армении
      </h1>
      <p class="mt-3 max-w-xl text-emerald-50">
        Общайтесь, делитесь опытом, знакомьтесь с владельцами рядом и находите проверенные
        ветеринарные клиники.
      </p>
      <div class="mt-6 flex flex-wrap gap-3">
        <button
          type="button"
          class="rounded-xl bg-amber-400 px-5 py-3 font-semibold text-slate-900 hover:bg-amber-300"
        >
          Присоединиться
        </button>
        <a
          href="#clinics"
          class="rounded-xl border border-white/60 px-5 py-3 font-semibold hover:bg-white/10"
        >
          Найти клинику
        </a>
      </div>

      <dl class="mt-8 grid grid-cols-2 gap-6 sm:grid-cols-4">
        <div v-for="stat in demoStats" :key="stat.label">
          <dd class="text-2xl font-bold">{{ stat.value }}</dd>
          <dt class="text-sm text-emerald-100">{{ stat.label }}</dt>
        </div>
      </dl>
    </section>

    <!-- Community: groups · feed · people -->
    <div class="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)_280px]">
      <!-- Groups -->
      <aside id="groups" class="scroll-mt-24">
        <h2 class="text-sm font-semibold tracking-wide text-slate-500 uppercase">Сообщества</h2>
        <ul class="mt-3 space-y-1">
          <li v-for="group in demoGroups" :key="group.id">
            <a
              href="#feed"
              class="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-white hover:shadow-sm"
            >
              <span class="text-xl">{{ group.emoji }}</span>
              <span class="min-w-0">
                <span class="block truncate text-sm font-medium">{{ group.name }}</span>
                <span class="block text-xs text-slate-500">
                  {{ group.members.toLocaleString('ru-RU') }} участников
                </span>
              </span>
            </a>
          </li>
        </ul>
      </aside>

      <!-- Feed -->
      <section id="feed" class="scroll-mt-24 space-y-4">
        <div class="rounded-2xl border border-slate-200 bg-white p-4">
          <div class="flex gap-3">
            <div
              class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-200 text-sm font-semibold text-slate-600"
            >
              Вы
            </div>
            <input
              type="text"
              placeholder="Расскажите о своём питомце или задайте вопрос…"
              aria-label="Новый пост"
              class="w-full rounded-xl bg-slate-100 px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-400"
            />
          </div>
          <div class="mt-3 flex items-center gap-4 text-sm text-slate-500">
            <span>📷 Фото</span>
            <span>📍 Место</span>
            <span>🐾 Питомец</span>
            <button
              type="button"
              class="ml-auto rounded-lg bg-emerald-600 px-4 py-1.5 font-medium text-white hover:bg-emerald-700"
            >
              Опубликовать
            </button>
          </div>
        </div>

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
            {{ topic }}
          </button>
        </div>

        <template v-for="(post, index) in visiblePosts" :key="post.id">
          <article data-test="post" class="rounded-2xl border border-slate-200 bg-white p-5">
            <header class="flex items-center gap-3">
              <div
                class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-semibold text-emerald-800"
              >
                {{ post.initials }}
              </div>
              <div class="min-w-0">
                <div class="text-sm font-semibold">{{ post.author }}</div>
                <div class="truncate text-xs text-slate-500">
                  🐾 {{ post.pet }} · {{ post.city }}
                </div>
              </div>
              <div class="ml-auto text-right">
                <span
                  class="rounded-full px-2 py-0.5 text-xs font-semibold"
                  :class="topicClass[post.topic]"
                >
                  {{ post.topic }}
                </span>
                <div class="mt-1 text-xs text-slate-400">{{ post.time }}</div>
              </div>
            </header>

            <p class="mt-3 text-slate-800">{{ post.text }}</p>

            <div
              v-if="post.photo"
              class="mt-3 flex h-48 items-center justify-center rounded-xl bg-gradient-to-br text-7xl"
              :class="post.photo.tint"
            >
              {{ post.photo.emoji }}
            </div>

            <footer class="mt-4 flex items-center gap-5 text-sm text-slate-500">
              <button
                type="button"
                data-test="like"
                class="font-medium hover:text-rose-600"
                :class="liked.has(post.id) ? 'text-rose-600' : ''"
                :aria-pressed="liked.has(post.id)"
                @click="toggleLike(post.id)"
              >
                {{ liked.has(post.id) ? '♥' : '♡' }}
                {{ post.likes + (liked.has(post.id) ? 1 : 0) }}
              </button>
              <span>💬 {{ post.comments }}</span>
              <span class="ml-auto">Поделиться</span>
            </footer>
          </article>

          <AdSlot v-if="index === 1" :ad="demoAds.feed" layout="banner" />
        </template>
      </section>

      <!-- People, events, ad -->
      <aside class="space-y-6">
        <AdSlot :ad="demoAds.sidebar" />

        <section id="people" class="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-4">
          <h2 class="font-semibold">Владельцы рядом</h2>
          <ul class="mt-3 space-y-4">
            <li v-for="owner in demoOwners" :key="owner.id" class="flex gap-3">
              <div
                class="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sm font-semibold text-sky-800"
              >
                {{ owner.initials }}
                <span class="absolute -right-1 -bottom-1 text-base">{{ owner.petEmoji }}</span>
              </div>
              <div class="min-w-0 flex-1">
                <div class="text-sm font-semibold">{{ owner.name }}</div>
                <div class="text-xs text-slate-500">{{ owner.pet }} · {{ owner.district }}</div>
                <div class="mt-0.5 text-xs text-slate-600">{{ owner.interest }}</div>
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
                  {{ requested.has(owner.id) ? 'Заявка отправлена' : 'Познакомиться' }}
                </button>
              </div>
            </li>
          </ul>
        </section>

        <section class="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 class="font-semibold">Ближайшие встречи</h2>
          <ul class="mt-3 space-y-3">
            <li v-for="event in demoEvents" :key="event.id" class="flex gap-3">
              <div
                class="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-violet-100 text-violet-900"
              >
                <span class="text-base leading-none font-bold">{{ event.day }}</span>
                <span class="text-[10px] uppercase">{{ event.month }}</span>
              </div>
              <div class="min-w-0">
                <div class="text-sm font-medium">{{ event.title }}</div>
                <div class="text-xs text-slate-500">{{ event.place }}</div>
                <div class="text-xs text-slate-500">Идут: {{ event.going }}</div>
              </div>
            </li>
          </ul>
        </section>
      </aside>
    </div>

    <AdSlot :ad="demoAds.banner" layout="banner" />

    <!-- Clinics -->
    <section id="clinics" class="scroll-mt-24">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <h2 class="text-2xl font-bold">Ветеринарные клиники</h2>
        <div class="flex flex-wrap gap-2">
          <input
            v-model="clinicQuery"
            type="search"
            placeholder="Название, адрес или услуга"
            aria-label="Поиск клиники"
            class="w-64 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-emerald-400"
          />
          <select
            v-model="activeCity"
            aria-label="Город"
            class="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
          >
            <option v-for="city in cities" :key="city">{{ city }}</option>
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
            Реклама
          </span>
          <div class="flex gap-4">
            <div
              class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-2xl"
            >
              🏥
            </div>
            <div class="min-w-0">
              <h3 class="font-semibold">{{ clinic.name }}</h3>
              <p class="text-sm text-slate-500">📍 {{ clinic.city }}, {{ clinic.address }}</p>
            </div>
          </div>
          <div class="mt-3 flex items-center gap-3 text-sm">
            <span class="font-semibold">★ {{ clinic.rating.toFixed(1) }}</span>
            <span class="text-slate-500">{{ clinic.reviews }} отзывов</span>
            <span
              class="ml-auto text-xs font-medium"
              :class="clinic.openNow ? 'text-emerald-700' : 'text-slate-400'"
            >
              {{ clinic.openNow ? 'Открыто' : 'Закрыто' }} · {{ clinic.hours }}
            </span>
          </div>
          <ul class="mt-3 flex flex-wrap gap-1.5">
            <li
              v-for="service in clinic.services"
              :key="service"
              class="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600"
            >
              {{ service }}
            </li>
          </ul>
          <div class="mt-4 flex gap-2">
            <button
              type="button"
              class="flex-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700"
            >
              Записаться
            </button>
            <button
              type="button"
              class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-100"
            >
              На карте
            </button>
          </div>
        </li>
      </ul>
      <p v-if="visibleClinics.length === 0" class="mt-6 text-center text-slate-500">
        Клиник по вашему запросу не найдено.
      </p>
    </section>
  </div>
</template>
