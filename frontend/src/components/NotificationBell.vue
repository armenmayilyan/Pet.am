<script setup lang="ts">
import { ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'

import { useLocalized } from '@/composables/useLocalized'
import { useTimeAgo } from '@/composables/useTimeAgo'
import { useNotificationsStore } from '@/stores/notifications'

const { t } = useI18n()
const { tr } = useLocalized()
const timeAgo = useTimeAgo()
const notifications = useNotificationsStore()
const route = useRoute()

const open = ref(false)
const icons = { like: '♥', comment: '💬', reply: '↩' } as const

const toggle = async () => {
  open.value = !open.value
  if (open.value) {
    // Fresh list (a withdrawn like removes its notification), then mark what is shown as seen.
    await notifications.load()
    void notifications.markRead()
  }
}

// Going anywhere closes the panel.
watch(
  () => route.fullPath,
  () => (open.value = false),
)
</script>

<template>
  <div class="relative" @keydown.esc="open = false">
    <button
      type="button"
      data-test="bell"
      class="relative rounded-lg border border-slate-300 px-2 py-1.5 hover:bg-slate-100 sm:px-2.5"
      :aria-label="t('notifications.title')"
      :aria-expanded="open"
      @click="toggle"
    >
      🔔
      <span
        v-if="notifications.unread > 0"
        data-test="bell-count"
        class="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[11px] font-bold text-white"
      >
        {{ notifications.unread > 99 ? '99+' : notifications.unread }}
      </span>
    </button>

    <template v-if="open">
      <button
        type="button"
        class="fixed inset-0 z-10 cursor-default"
        tabindex="-1"
        :aria-label="t('home.post.cancel')"
        @click="open = false"
      />
      <section
        data-test="notifications"
        class="fixed inset-x-2 top-16 z-20 max-h-[70vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-96"
      >
        <h2 class="border-b border-slate-100 px-4 py-3 font-semibold">
          {{ t('notifications.title') }}
        </h2>
        <ul>
          <li v-for="item in notifications.items" :key="item.id" data-test="notification">
            <RouterLink
              :to="{ name: 'post', params: { id: item.post_id } }"
              class="flex gap-3 px-4 py-3 text-left hover:bg-slate-50"
              :class="item.read ? '' : 'bg-emerald-50/60'"
            >
              <span
                class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm"
                :class="item.type === 'like' ? 'text-rose-600' : 'text-emerald-700'"
              >
                {{ icons[item.type] }}
              </span>
              <span class="min-w-0">
                <span class="block text-sm font-medium text-slate-900">
                  {{ t(`notifications.${item.type}`, { name: tr(item.actor.name) }) }}
                </span>
                <span v-if="item.excerpt" class="block truncate text-sm text-slate-500">
                  {{ tr(item.excerpt) }}
                </span>
                <span class="block text-xs text-slate-400">{{ timeAgo(item.created_at) }}</span>
              </span>
            </RouterLink>
          </li>
        </ul>
        <p v-if="notifications.items.length === 0" class="px-4 py-8 text-center text-sm text-slate-500">
          {{ t('notifications.empty') }}
        </p>
      </section>
    </template>
  </div>
</template>
