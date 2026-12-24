<script setup lang="ts">
import { nextTick, onMounted, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { animalCategories, type CategoryFilter } from '@/config/animal-categories'

const selected = defineModel<CategoryFilter>({ required: true })

const { t } = useI18n()

const options = [{ key: 'all', emoji: '🐾' }, ...animalCategories] as const

// On a phone the row scrolls sideways: keep the chosen category in view.
const list = useTemplateRef<HTMLUListElement>('list')

const revealSelected = async () => {
  await nextTick()
  const button = list.value?.querySelector<HTMLElement>('[aria-pressed="true"]')
  if (!button || !list.value) return
  list.value.scrollTo?.({ left: button.offsetLeft - list.value.offsetLeft - 16 })
}

onMounted(revealSelected)
watch(selected, revealSelected)
</script>

<template>
  <nav :aria-label="t('categories.title')">
    <ul ref="list" class="flex gap-2 overflow-x-auto pb-1">
      <li v-for="option in options" :key="option.key" class="shrink-0">
        <button
          type="button"
          data-test="category"
          :data-category="option.key"
          class="flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium whitespace-nowrap transition"
          :class="
            selected === option.key
              ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
              : 'border-slate-300 bg-white text-slate-700 hover:border-emerald-400 hover:bg-emerald-50'
          "
          :aria-pressed="selected === option.key"
          @click="selected = option.key"
        >
          <span class="text-lg leading-none">{{ option.emoji }}</span>
          {{ t(`categories.${option.key}`) }}
        </button>
      </li>
    </ul>
  </nav>
</template>
