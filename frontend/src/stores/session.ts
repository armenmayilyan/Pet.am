import { ref } from 'vue'
import { defineStore } from 'pinia'

import i18n from '@/i18n'
import { api, ApiError, onUnauthorized, setToken } from '@/services/api'
import { useToastsStore } from '@/stores/toasts'
import type { ApiSession, ApiUser } from '@/types/api'

const STORAGE_KEY = 'pet-am.token'

const saved = () => {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

/**
 * Who the visitor is: a registered person, or a guest account created on the first visit
 * so that likes and comments work before registration. Either way the browser holds a token.
 */
export const useSessionStore = defineStore('session', () => {
  const toasts = useToastsStore()
  const user = ref<ApiUser | null>(null)
  let pending: Promise<void> | null = null

  const adopt = ({ token, user: account }: ApiSession) => {
    setToken(token)
    user.value = account
    try {
      localStorage.setItem(STORAGE_KEY, token)
    } catch {
      // Without storage the session lasts until the page is closed.
    }
  }

  const createGuest = async () => adopt(await api.createGuest(i18n.global.locale.value))

  const start = async () => {
    const token = saved()
    if (token) {
      setToken(token)
      try {
        user.value = await api.me()
        return
      } catch (error) {
        // An unusable token (signed out elsewhere, wiped database) is replaced; other errors are real.
        if (!(error instanceof ApiError) || error.kind !== 'unauthorized') throw error
      }
    }
    await createGuest()
  }

  /** Makes sure there is a session. Concurrent callers share one attempt; a failed one can be retried. */
  const ensure = () => {
    pending ??= start().catch((error) => {
      pending = null
      throw error
    })
    return pending
  }

  // A request made with a token the server no longer accepts: continue as a guest, then it is retried.
  onUnauthorized(async () => {
    const wasRegistered = user.value !== null && !user.value.is_guest
    setToken(null)
    await createGuest()
    if (wasRegistered) toasts.show('auth.sessionEnded')
  })

  const register = async (data: Parameters<typeof api.register>[0]) => {
    // Sent with the guest token, so the guest's comments and likes move to the new account.
    await ensure().catch(() => {})
    adopt(await api.register(data))
  }

  const login = async (data: Parameters<typeof api.login>[0]) => adopt(await api.login(data))

  const logout = async () => {
    try {
      await api.logout()
    } catch {
      // Offline or already signed out: forget the token on this device anyway.
    }
    setToken(null)
    await createGuest()
  }

  const isMe = (userId: number) => user.value?.id === userId

  const setUser = (updated: ApiUser) => {
    user.value = updated
  }

  // Signed in or out in another tab: this tab must not keep acting as the old account.
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (event) => {
      if (event.key === STORAGE_KEY && event.newValue !== event.oldValue) location.reload()
    })
  }

  return { user, ensure, register, login, logout, isMe, setUser }
})
