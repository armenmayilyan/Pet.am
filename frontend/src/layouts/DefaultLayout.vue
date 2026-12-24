<script setup lang="ts">
import { RouterLink } from 'vue-router'

const navigation = [
  { label: 'Лента', href: '#feed' },
  { label: 'Сообщества', href: '#groups' },
  { label: 'Знакомства', href: '#people' },
  { label: 'Клиники', href: '#clinics' },
]
</script>

<template>
  <div class="flex min-h-screen flex-col bg-slate-50 text-slate-900">
    <div class="bg-amber-100 px-4 py-1.5 text-center text-xs text-amber-900">
      Демо-режим: все люди, питомцы, клиники и рекламодатели вымышлены.
    </div>

    <header class="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div class="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3">
        <RouterLink :to="{ name: 'home' }" class="text-xl font-bold text-emerald-700">
          🐾 Pet.am
        </RouterLink>

        <nav class="hidden flex-1 gap-5 text-sm font-medium text-slate-600 md:flex">
          <a
            v-for="item in navigation"
            :key="item.href"
            :href="item.href"
            class="hover:text-emerald-700"
          >
            {{ item.label }}
          </a>
        </nav>

        <div class="ml-auto flex items-center gap-3 text-sm">
          <span class="hidden text-slate-500 sm:inline">ՀԱՅ · <b class="text-slate-900">РУС</b> · ENG</span>
          <button
            type="button"
            class="rounded-lg border border-slate-300 px-3 py-1.5 font-medium hover:bg-slate-100"
          >
            Войти
          </button>
          <button
            type="button"
            class="rounded-lg bg-emerald-600 px-3 py-1.5 font-medium text-white hover:bg-emerald-700"
          >
            + Пост
          </button>
        </div>
      </div>
    </header>

    <main class="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <slot />
    </main>

    <footer class="border-t border-slate-200 bg-white">
      <div
        class="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-slate-500 sm:flex-row sm:justify-between"
      >
        <span>© 2026 Pet.am — сообщество владельцев животных в Армении</span>
        <span>О проекте · Правила · Рекламодателям · Контакты</span>
      </div>
    </footer>
  </div>
</template>
