import axios, { AxiosError, type AxiosRequestConfig } from 'axios'

import type {
  ApiComment,
  ApiConfig,
  ApiNotification,
  ApiPost,
  ApiProfile,
  ApiSession,
  ApiUser,
} from '@/types/api'
import type { AnimalCategory } from '@/config/animal-categories'
import type { TopicKey } from '@/types/demo'

export type ApiErrorKind = 'network' | 'unauthorized' | 'notFound' | 'rateLimit' | 'validation' | 'server'

/** Every failed request becomes one of these, so callers never deal with raw HTTP details. */
export class ApiError extends Error {
  constructor(
    public readonly kind: ApiErrorKind,
    /** Field errors from the server, for forms. */
    public readonly fields: Record<string, string[]> = {},
  ) {
    super(kind)
  }
}

const toApiError = (error: unknown): ApiError => {
  if (error instanceof ApiError) return error
  if (!(error instanceof AxiosError) || !error.response) return new ApiError('network')

  const { status, data } = error.response
  if (status === 401) return new ApiError('unauthorized')
  if (status === 404) return new ApiError('notFound')
  if (status === 429) return new ApiError('rateLimit')
  if (status === 422) return new ApiError('validation', data?.errors ?? {})
  return new ApiError('server')
}

const http = axios.create({
  baseURL: '/api/v1',
  timeout: 15_000,
  headers: { Accept: 'application/json' },
})

let token: string | null = null
export const setToken = (value: string | null) => {
  token = value
}
export const getToken = () => token

/** Set by the session store: gets a fresh guest token when the saved one stops working. */
let renewSession: (() => Promise<void>) | null = null
export const onUnauthorized = (handler: () => Promise<void>) => {
  renewSession = handler
}

interface RequestConfig extends AxiosRequestConfig {
  /** Return the whole answer, not only its `data` field. */
  raw?: boolean
  /** A 401 here is an answer (wrong password), not an expired session. */
  noRenew?: boolean
}

const request = async <T>(config: RequestConfig, retried = false): Promise<T> => {
  try {
    const response = await http.request<{ data: T }>({
      ...config,
      headers: { ...config.headers, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    })
    return (config.raw ? response.data : response.data?.data) as T
  } catch (error) {
    const apiError = toApiError(error)
    if (apiError.kind === 'unauthorized' && renewSession && !retried && !config.noRenew) {
      await renewSession()
      return request<T>(config, true)
    }
    throw apiError
  }
}

export interface PostInput {
  body: string
  category: AnimalCategory
  topic: TopicKey
}

export const api = {
  config: () => request<ApiConfig>({ url: '/config' }),

  createGuest: (locale: string) =>
    request<ApiSession>({ method: 'post', url: '/guest', data: { locale } }),
  /** Sent with a guest token, this turns the guest into the new account. */
  register: (data: { name: string; email: string; password: string; password_confirmation: string }) =>
    request<ApiSession>({ method: 'post', url: '/register', data, noRenew: true }),
  login: (data: { email: string; password: string }) =>
    request<ApiSession>({ method: 'post', url: '/login', data, noRenew: true }),
  logout: () => request<void>({ method: 'post', url: '/logout', noRenew: true }),
  me: () => request<ApiUser>({ url: '/me' }),
  updateMe: (data: { name?: string; city?: string; bio?: string }) =>
    request<ApiUser>({ method: 'patch', url: '/me', data }),

  posts: () => request<ApiPost[]>({ url: '/posts' }),
  post: (id: number) => request<ApiPost>({ url: `/posts/${id}` }),
  /** `clientId` identifies this attempt; sending it again never creates a second post. */
  createPost: (data: PostInput, clientId: string) =>
    request<ApiPost>({ method: 'post', url: '/posts', data: { ...data, client_id: clientId } }),
  updatePost: (id: number, data: PostInput) =>
    request<ApiPost>({ method: 'patch', url: `/posts/${id}`, data }),
  deletePost: (id: number) => request<void>({ method: 'delete', url: `/posts/${id}` }),
  /** Safe to repeat: the server puts the like into the wanted state, it does not toggle. */
  setLike: (postId: number, liked: boolean) =>
    request<ApiPost>({ method: liked ? 'put' : 'delete', url: `/posts/${postId}/like` }),

  /** `clientId` identifies this attempt; sending it again never creates a second comment. */
  createComment: (postId: number, body: string, clientId: string, parentId: number | null) =>
    request<ApiComment>({
      method: 'post',
      url: `/posts/${postId}/comments`,
      data: { body, client_id: clientId, parent_id: parentId },
    }),
  deleteComment: (commentId: number) =>
    request<void>({ method: 'delete', url: `/comments/${commentId}` }),

  notifications: () =>
    request<{ data: ApiNotification[]; meta: { unread: number } }>({
      url: '/notifications',
      raw: true,
    }),
  readNotifications: () => request<void>({ method: 'post', url: '/notifications/read' }),

  profile: (username: string) =>
    request<ApiProfile>({ url: `/users/${encodeURIComponent(username)}` }),
}
