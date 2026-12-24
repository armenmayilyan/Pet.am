<script setup lang="ts">
import { useI18n } from 'vue-i18n'

import { useFeedStore } from '@/stores/feed'

const { t } = useI18n()
const feed = useFeedStore()
</script>

<template>
  <span
    data-test="live-status"
    :data-status="feed.liveStatus"
    class="hidden items-center gap-1.5 text-xs text-slate-500 md:flex"
    :title="
      feed.liveStatus === 'live'
        ? t('live.live')
        : feed.liveStatus === 'connecting'
          ? t('live.connecting')
          : t('live.offline')
    "
  >
    <span
      class="h-2 w-2 rounded-full"
      :class="
        feed.liveStatus === 'live'
          ? 'bg-emerald-500'
          : feed.liveStatus === 'connecting'
            ? 'animate-pulse bg-amber-400'
            : 'bg-rose-500'
      "
    />
    <span class="sr-only lg:not-sr-only">
      {{ feed.liveStatus === 'live' ? 'Live' : feed.liveStatus === 'connecting' ? '…' : 'Offline' }}
    </span>
  </span>
</template>
