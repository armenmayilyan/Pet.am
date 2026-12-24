<script setup lang="ts">
import { onMounted } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'

import LiveIndicator from '@/components/LiveIndicator.vue'
import NotificationBell from '@/components/NotificationBell.vue'
import ToastHost from '@/components/ToastHost.vue'
import { useLocalized } from '@/composables/useLocalized'
import { localeLabels, locales, setLocale } from '@/i18n'
import { useSessionStore } from '@/stores/session'
import { useToastsStore } from '@/stores/toasts'

const { t, locale } = useI18n()
const { tr } = useLocalized()
const session = useSessionStore()
const toasts = useToastsStore()
const router = useRouter()

// Every page needs to know who is looking at it; a failure here is reported by the page itself.
onMounted(() => void session.ensure().catch(() => {}))

const logout = async () => {
  await session.logout()
  toasts.show('auth.loggedOut', 'success')
  await router.push({ name: 'home' })
}

const navigation = [
  { key: 'feed', href: '#feed' },
  { key: 'groups', href: '#groups' },
  { key: 'people', href: '#people' },
  { key: 'clinics', href: '#clinics' },
] as const
</script>

<template>
  <div class="flex min-h-screen flex-col bg-slate-50 text-slate-900">
    <div class="bg-amber-100 px-4 py-1.5 text-center text-xs text-amber-900">
      {{ t('layout.demoNotice') }}
    </div>

    <header class="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div class="mx-auto flex max-w-6xl items-center gap-2 px-3 py-3 sm:gap-6 sm:px-4">
        <RouterLink
          :to="{ name: 'home' }"
          class="text-lg font-bold whitespace-nowrap text-emerald-700 sm:text-xl"
          aria-label="Pet.am"
        >
          <!-- The narrowest phones keep the paw and drop the word, so every control stays on screen. -->
          🐾 <span class="max-[359px]:hidden">Pet.am</span>
        </RouterLink>

        <nav class="hidden flex-1 gap-5 text-sm font-medium text-slate-600 md:flex">
          <a
            v-for="item in navigation"
            :key="item.href"
            :href="`/${item.href}`"
            @click.prevent="router.push({ name: 'home', hash: item.href })"
            class="hover:text-emerald-700"
          >
            {{ t(`layout.nav.${item.key}`) }}
          </a>
        </nav>

        <div class="ml-auto flex items-center gap-1.5 text-sm sm:gap-3">
          <div class="flex sm:gap-1" role="group" :aria-label="t('layout.language')">
            <button
              v-for="code in locales"
              :key="code"
              type="button"
              data-test="locale"
              class="rounded-md px-1 py-1 text-xs font-semibold sm:px-1.5"
              :class="
                locale === code ? 'bg-slate-900 text-white' : 'text-slate-500 hover:bg-slate-100'
              "
              :aria-pressed="locale === code"
              @click="setLocale(code)"
            >
              {{ localeLabels[code] }}
            </button>
          </div>
          <LiveIndicator />
          <NotificationBell v-if="session.user" />
          <!-- On a phone the header has no room for both this and "log in"; a guest needs the latter more. -->
          <RouterLink
            v-if="session.user"
            :to="{ name: 'profile', params: { username: session.user.username } }"
            data-test="my-profile"
            class="items-center gap-2 rounded-lg border border-slate-300 py-1 pr-1 pl-1 font-medium whitespace-nowrap hover:bg-slate-100 sm:pr-3"
            :class="session.user.is_guest ? 'hidden sm:flex' : 'flex'"
            :title="t('layout.myProfile')"
          >
            <span
              class="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-semibold text-white"
            >
              {{ tr(session.user.initials) }}
            </span>
            <span class="hidden max-w-32 truncate sm:inline">{{ tr(session.user.name) }}</span>
          </RouterLink>
          <RouterLink
            v-if="!session.user || session.user.is_guest"
            :to="{ name: 'login' }"
            data-test="login-link"
            class="rounded-lg border border-slate-300 px-2 py-1.5 font-medium whitespace-nowrap hover:bg-slate-100 sm:px-3"
          >
            {{ t('layout.login') }}
          </RouterLink>
          <button
            v-else
            type="button"
            data-test="logout"
            class="hidden rounded-lg border border-slate-300 px-3 py-1.5 font-medium whitespace-nowrap hover:bg-slate-100 sm:block"
            @click="logout"
          >
            {{ t('auth.logout') }}
          </button>
          <RouterLink
            :to="{ name: 'home', hash: '#composer' }"
            class="hidden rounded-lg bg-emerald-600 px-3 py-1.5 font-medium whitespace-nowrap text-white hover:bg-emerald-700 lg:block"
          >
            {{ t('layout.newPost') }}
          </RouterLink>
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
        <span>{{ t('layout.footer.copyright') }}</span>
        <span>{{ t('layout.footer.links') }}</span>
      </div>
    </footer>

    <ToastHost />
  </div>
</template>
