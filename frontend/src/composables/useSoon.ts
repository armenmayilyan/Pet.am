import { useToastsStore } from '@/stores/toasts'

/** For controls whose feature is planned but not built yet: say so instead of doing nothing. */
export function useSoon() {
  const toasts = useToastsStore()
  return () => toasts.show('soon', 'success')
}
