import { ref } from 'vue'
import { defineStore } from 'pinia'

export interface Toast {
  id: number
  /** An i18n key. */
  message: string
  kind: 'error' | 'success'
}

/** Short messages at the bottom of the screen: errors that need no decision, confirmations. */
export const useToastsStore = defineStore('toasts', () => {
  const toasts = ref<Toast[]>([])
  let nextId = 1

  const dismiss = (id: number) => {
    toasts.value = toasts.value.filter((toast) => toast.id !== id)
  }

  const show = (message: string, kind: Toast['kind'] = 'error') => {
    // The same message twice in a row is noise.
    if (toasts.value.some((toast) => toast.message === message)) return
    const id = nextId++
    toasts.value.push({ id, message, kind })
    setTimeout(() => dismiss(id), 6000)
  }

  return { toasts, show, dismiss }
})
