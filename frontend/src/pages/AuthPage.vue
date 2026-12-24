<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'

import { ApiError } from '@/services/api'
import { useFeedStore } from '@/stores/feed'
import { useSessionStore } from '@/stores/session'
import { useToastsStore } from '@/stores/toasts'

const props = defineProps<{ mode: 'login' | 'register' }>()

const { t } = useI18n()
const router = useRouter()
const session = useSessionStore()
const feed = useFeedStore()
const toasts = useToastsStore()

const form = reactive({ name: '', email: '', password: '', password_confirmation: '' })
/** i18n keys, per field; `form` is for the whole form. */
const errors = ref<Record<string, string>>({})
const sending = ref(false)
const registering = computed(() => props.mode === 'register')

onMounted(() => void feed.start())

// Someone who is already signed in has nothing to do here.
watch(
  () => session.user,
  (user) => {
    if (user && !user.is_guest && !sending.value) void router.replace({ name: 'home' })
  },
  { immediate: true },
)
watch(
  () => props.mode,
  () => (errors.value = {}),
)

/** The server answers in English; show our own wording, in the visitor's language. */
const explain = (fields: Record<string, string[]>) => {
  const result: Record<string, string> = {}
  if (fields.name) result.name = 'auth.nameRule'
  if (fields.email) {
    result.email = fields.email.some((text) => text.includes('taken')) ? 'auth.emailTaken' : 'auth.emailInvalid'
  }
  if (fields.password) {
    result.password = fields.password.some((text) => text.includes('confirmation'))
      ? 'auth.passwordMismatch'
      : 'auth.passwordRule'
  }
  return result
}

const submit = async () => {
  if (sending.value) return
  errors.value = {}

  if (registering.value && form.password !== form.password_confirmation) {
    errors.value = { password: 'auth.passwordMismatch' }
    return
  }

  sending.value = true
  try {
    if (registering.value) await session.register({ ...form })
    else await session.login({ email: form.email, password: form.password })
    toasts.show('auth.welcome', 'success')
    await router.replace({ name: 'home' })
  } catch (error) {
    const kind = error instanceof ApiError ? error.kind : 'server'
    if (kind === 'validation') {
      errors.value = registering.value
        ? explain((error as ApiError).fields)
        : { form: 'auth.failed' }
    } else {
      errors.value = {
        form: kind === 'rateLimit' ? 'auth.throttled' : kind === 'network' ? 'errors.network' : 'errors.generic',
      }
    }
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-md">
    <form
      data-test="auth-form"
      class="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8"
      novalidate
      @submit.prevent="submit"
    >
      <h1 class="text-2xl font-bold">
        {{ registering ? t('auth.registerTitle') : t('auth.loginTitle') }}
      </h1>

      <p
        v-if="registering && session.user?.is_guest"
        class="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900"
      >
        {{ t('auth.keepData') }}
      </p>

      <p
        v-if="errors.form"
        data-test="auth-error"
        role="alert"
        class="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800"
      >
        {{ t(errors.form) }}
      </p>

      <label v-if="registering" class="block text-sm font-medium">
        {{ t('auth.name') }}
        <input
          v-model="form.name"
          data-test="auth-name"
          type="text"
          autocomplete="name"
          maxlength="40"
          required
          class="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-normal outline-none focus:ring-2 focus:ring-emerald-400"
        />
        <span v-if="errors.name" data-test="field-error" class="mt-1 block text-xs text-rose-600">
          {{ t(errors.name) }}
        </span>
      </label>

      <label class="block text-sm font-medium">
        {{ t('auth.email') }}
        <input
          v-model="form.email"
          data-test="auth-email"
          type="email"
          autocomplete="email"
          maxlength="255"
          required
          class="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-normal outline-none focus:ring-2 focus:ring-emerald-400"
        />
        <span v-if="errors.email" data-test="field-error" class="mt-1 block text-xs text-rose-600">
          {{ t(errors.email) }}
        </span>
      </label>

      <label class="block text-sm font-medium">
        {{ t('auth.password') }}
        <input
          v-model="form.password"
          data-test="auth-password"
          type="password"
          :autocomplete="registering ? 'new-password' : 'current-password'"
          maxlength="200"
          required
          class="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-normal outline-none focus:ring-2 focus:ring-emerald-400"
        />
        <span v-if="errors.password" data-test="field-error" class="mt-1 block text-xs text-rose-600">
          {{ t(errors.password) }}
        </span>
        <span v-else-if="registering" class="mt-1 block text-xs font-normal text-slate-500">
          {{ t('auth.passwordRule') }}
        </span>
      </label>

      <label v-if="registering" class="block text-sm font-medium">
        {{ t('auth.passwordConfirm') }}
        <input
          v-model="form.password_confirmation"
          data-test="auth-password-confirm"
          type="password"
          autocomplete="new-password"
          maxlength="200"
          required
          class="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-normal outline-none focus:ring-2 focus:ring-emerald-400"
        />
      </label>

      <button
        type="submit"
        data-test="auth-submit"
        :disabled="sending"
        class="w-full rounded-xl bg-emerald-600 px-4 py-2.5 font-medium text-white hover:bg-emerald-700 disabled:bg-slate-300"
      >
        {{ registering ? t('auth.register') : t('auth.login') }}
      </button>

      <p class="text-center text-sm text-slate-600">
        {{ registering ? t('auth.haveAccount') : t('auth.noAccount') }}
        <RouterLink
          :to="{ name: registering ? 'login' : 'register' }"
          data-test="auth-switch"
          class="font-medium text-emerald-700 hover:underline"
        >
          {{ registering ? t('auth.login') : t('auth.register') }}
        </RouterLink>
      </p>
    </form>
  </div>
</template>
