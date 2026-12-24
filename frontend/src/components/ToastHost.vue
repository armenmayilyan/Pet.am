<script setup lang="ts">
import { useI18n } from 'vue-i18n'

import { useToastsStore } from '@/stores/toasts'

const { t } = useI18n()
const toasts = useToastsStore()
</script>

<template>
  <div
    class="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex flex-col items-center gap-2 px-4"
    aria-live="assertive"
  >
    <div
      v-for="toast in toasts.toasts"
      :key="toast.id"
      data-test="toast"
      role="alert"
      class="pointer-events-auto flex max-w-md items-center gap-3 rounded-xl px-4 py-3 text-sm text-white shadow-lg"
      :class="toast.kind === 'error' ? 'bg-rose-600' : 'bg-emerald-700'"
    >
      <span>{{ t(toast.message) }}</span>
      <button
        type="button"
        class="ml-auto text-white/80 hover:text-white"
        :aria-label="t('home.post.cancel')"
        @click="toasts.dismiss(toast.id)"
      >
        ✕
      </button>
    </div>
  </div>
</template>
