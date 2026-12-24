import Echo from 'laravel-echo'
import Pusher from 'pusher-js'

import { getToken } from '@/services/api'
import type { ApiConfig, LiveEvents } from '@/types/api'

export type LiveStatus = 'off' | 'connecting' | 'live' | 'offline'

export interface LiveHandlers {
  onEvent: <K extends keyof LiveEvents>(name: K, payload: LiveEvents[K]) => void
  onStatus: (status: LiveStatus) => void
  /** The connection came back after a break: updates may have been missed meanwhile. */
  onReconnect: () => void
}

export interface LiveConnection {
  /** Listens to the private channel of this person (their notifications); null to stop. */
  setUser: (userId: number | null) => void
  stop: () => void
}

/** Sent to everyone on the public channel. */
const PUBLIC_EVENTS = [
  'post.likes',
  'post.created',
  'post.updated',
  'post.deleted',
  'comment.created',
  'comment.deleted',
  'user.updated',
] as const satisfies readonly (keyof LiveEvents)[]

type Callback = (error: Error | null, data: { auth: string } | null) => void

/**
 * Opens the WebSocket connection to the realtime server.
 * The library reconnects by itself; we report the status and tell the caller when to resync.
 */
export function connectLive(config: ApiConfig['live'], handlers: LiveHandlers): LiveConnection {
  if (!config.enabled) {
    handlers.onStatus('off')
    return { setUser: () => {}, stop: () => {} }
  }

  const secure = location.protocol === 'https:'
  const port = Number(location.port) || (secure ? 443 : 80)

  const echo = new Echo({
    broadcaster: 'reverb',
    Pusher,
    key: config.key,
    // Same address as the page: the dev server (and later the web server) forwards /app.
    wsHost: location.hostname,
    wsPort: port,
    wssPort: port,
    forceTLS: secure,
    enabledTransports: ['ws', 'wss'],
    // Private channels: the server checks, with the API token in use right now,
    // that the channel belongs to this person.
    authorizer: (channel: { name: string }) => ({
      authorize: (socketId: string, callback: Callback) => {
        fetch('/api/broadcasting/auth', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${getToken() ?? ''}`,
          },
          body: JSON.stringify({ socket_id: socketId, channel_name: channel.name }),
        })
          .then((response) =>
            response.ok ? response.json() : Promise.reject(new Error(String(response.status))),
          )
          .then((data) => callback(null, data))
          .catch((error: Error) => callback(error, null))
      },
    }),
  })

  const channel = echo.channel(config.channel)
  for (const name of PUBLIC_EVENTS) {
    channel.listen(`.${name}`, (payload: LiveEvents[typeof name]) => handlers.onEvent(name, payload))
  }

  let wasConnected = false
  handlers.onStatus('connecting')
  echo.connector.pusher.connection.bind('state_change', ({ current }: { current: string }) => {
    if (current === 'connected') {
      handlers.onStatus('live')
      if (wasConnected) handlers.onReconnect()
      wasConnected = true
    } else if (current === 'connecting' && !wasConnected) {
      handlers.onStatus('connecting')
    } else {
      handlers.onStatus('offline')
    }
  })

  let userChannel: string | null = null
  const setUser = (userId: number | null) => {
    const next = userId === null ? null : `users.${userId}`
    if (next === userChannel) return
    if (userChannel) echo.leave(userChannel)
    userChannel = next
    if (next) {
      echo
        .private(next)
        .listen('.notification.created', (payload: LiveEvents['notification.created']) =>
          handlers.onEvent('notification.created', payload),
        )
        .listen('.notification.deleted', (payload: LiveEvents['notification.deleted']) =>
          handlers.onEvent('notification.deleted', payload),
        )
    }
  }

  return { setUser, stop: () => echo.disconnect() }
}
