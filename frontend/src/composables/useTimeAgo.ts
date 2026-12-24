import { ref } from 'vue'
import { useI18n } from 'vue-i18n'

// One shared clock: every "5 minutes ago" on the page moves on without a reload.
const now = ref(Date.now())
if (typeof window !== 'undefined') setInterval(() => (now.value = Date.now()), 30_000)

/** "just now", "5 minutes ago", "2 days ago" in the current interface language. */
export function useTimeAgo() {
  const { t, locale } = useI18n()

  return (time: number | string) => {
    const timestamp = typeof time === 'string' ? Date.parse(time) : time
    const minutes = Math.floor((now.value - timestamp) / 60_000)
    if (minutes < 1) return t('home.post.justNow')

    const format = new Intl.RelativeTimeFormat(locale.value, { numeric: 'always' })
    if (minutes < 60) return format.format(-minutes, 'minute')
    if (minutes < 60 * 24) return format.format(-Math.floor(minutes / 60), 'hour')
    return format.format(-Math.floor(minutes / (60 * 24)), 'day')
  }
}
