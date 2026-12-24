<script setup lang="ts">
import { useI18n } from 'vue-i18n'

import { useLocalized } from '@/composables/useLocalized'
import { useSoon } from '@/composables/useSoon'
import type { DemoAd } from '@/types/demo'

const { t } = useI18n()
const { tr } = useLocalized()
const soon = useSoon()

defineProps<{
  ad: DemoAd
  layout?: 'card' | 'banner'
}>()
</script>

<template>
  <aside
    data-test="ad-slot"
    :aria-label="t('ad.label')"
    class="relative overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br p-5"
    :class="[ad.tint, layout === 'banner' ? 'sm:flex sm:items-center sm:gap-6 sm:px-8' : '']"
  >
    <span
      class="absolute top-2 right-2 rounded bg-white/80 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-slate-600 uppercase"
    >
      {{ t('ad.label') }}
    </span>
    <div class="text-4xl" :class="layout === 'banner' ? 'sm:text-5xl' : ''">{{ ad.emoji }}</div>
    <div class="mt-2 flex-1 sm:mt-0" :class="layout === 'banner' ? '' : 'sm:mt-2'">
      <p class="text-xs font-medium text-slate-600">{{ tr(ad.advertiser) }}</p>
      <h3 class="font-semibold text-slate-900">{{ tr(ad.title) }}</h3>
      <p class="mt-1 text-sm text-slate-700">{{ tr(ad.text) }}</p>
    </div>
    <button
      type="button"
      class="mt-3 rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-700"
      :class="layout === 'banner' ? 'sm:mt-0 sm:shrink-0' : ''"
      @click="soon"
    >
      {{ tr(ad.cta) }}
    </button>
  </aside>
</template>
