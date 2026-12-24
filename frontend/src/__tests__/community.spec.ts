import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import type { Component } from 'vue'
import { createPinia } from 'pinia'

import NotificationBell from '@/components/NotificationBell.vue'
import ToastHost from '@/components/ToastHost.vue'
import i18n, { locales, setLocale } from '@/i18n'
import en from '@/i18n/locales/en'
import hy from '@/i18n/locales/hy'
import ru from '@/i18n/locales/ru'
import { demoClinics } from '@/mocks/demo-data'
import DefaultLayout from '@/layouts/DefaultLayout.vue'
import AuthPage from '@/pages/AuthPage.vue'
import HomePage from '@/pages/HomePage.vue'
import PostPage from '@/pages/PostPage.vue'
import ProfilePage from '@/pages/ProfilePage.vue'
import router from '@/router'
import type { LiveHandlers } from '@/services/live'
import type {
  ApiComment,
  ApiNotification,
  ApiPost,
  ApiProfile,
  ApiUser,
  LiveEvents,
} from '@/types/api'

// ---------------------------------------------------------------------------------------------
// A small stand-in for the server and for the live connection.
// ---------------------------------------------------------------------------------------------

const server = vi.hoisted(() => ({
  posts: [] as ApiPost[],
  profiles: {} as Record<string, ApiProfile>,
  me: null as ApiUser | null,
  nextId: 100,
  notifications: [] as ApiNotification[],
  fail: { posts: false, like: false, comment: false, remove: false, post: false },
  /** When set, like requests wait for it: lets a test act while a request is on its way. */
  likeGate: null as Promise<void> | null,
  commentGate: null as Promise<void> | null,
  calls: {
    like: [] as [number, boolean][],
    comment: [] as [number, string, string, number | null][],
    remove: [] as number[],
    posts: 0,
    createPost: [] as [string, string, string, string][],
    updatePost: [] as [number, string][],
    deletePost: [] as number[],
    register: [] as { name: string; email: string }[],
    read: 0,
  },
  /** Whose private channel the page listens to. */
  liveUser: null as number | null,
  live: null as LiveHandlers | null,
}))

vi.mock('@/services/live', () => ({
  connectLive: (_config: unknown, handlers: LiveHandlers) => {
    server.live = handlers
    handlers.onStatus('live')
    return { setUser: (id: number | null) => (server.liveUser = id), stop: () => {} }
  },
}))

vi.mock('@/services/api', async (original) => {
  const actual = await original<typeof import('@/services/api')>()
  const { ApiError } = actual
  const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value))
  const post = (id: number) => {
    const found = server.posts.find((item) => item.id === id)
    if (!found) throw new ApiError('notFound')
    return found
  }

  return {
    ...actual,
    api: {
      config: async () => ({ live: { enabled: true, key: 'key', channel: 'feed' } }),
      createGuest: async () => ({ token: 'token', user: copy(server.me) }),
      me: async () => copy(server.me),
      register: async (data: { name: string; email: string; password: string }) => {
        server.calls.register.push({ name: data.name, email: data.email })
        if (data.email === 'taken@example.com') {
          throw new ApiError('validation', { email: ['The email has already been taken.'] })
        }
        if (data.password.length < 8) {
          throw new ApiError('validation', { password: ['The password field must be at least 8 characters.'] })
        }
        // The guest becomes the account: same id.
        server.me = { ...server.me!, name: data.name, initials: 'М', is_guest: false }
        return { token: 'account', user: copy(server.me) }
      },
      login: async (data: { email: string; password: string }) => {
        if (data.password === 'too-many') throw new ApiError('rateLimit')
        if (data.password !== 'right-password') {
          throw new ApiError('validation', { email: ['These credentials do not match our records.'] })
        }
        server.me = { id: 60, username: 'mariam', name: 'Мариам', initials: 'М', is_guest: false }
        return { token: 'account', user: copy(server.me) }
      },
      logout: async () => {
        server.me = { id: 51, username: 'guest-new', name: 'Гость 2', initials: 'Г', is_guest: true }
      },
      post: async (id: number) => copy(post(id)),
      createPost: async (data: { body: string; category: ApiPost['category']; topic: ApiPost['topic'] }, clientId: string) => {
        server.calls.createPost.push([data.body, data.category, data.topic, clientId])
        if (server.fail.post) throw new ApiError('network')
        const created: ApiPost = {
          id: server.nextId++,
          category: data.category,
          topic: data.topic,
          author: copy(server.me!),
          text: data.body,
          pet: null,
          city: null,
          photo: null,
          created_at: new Date().toISOString(),
          edited: false,
          likes_count: 0,
          likes_revision: 0,
          liked: false,
          comments: [],
        }
        server.posts.unshift(created)
        return copy(created)
      },
      updatePost: async (id: number, data: { body: string }) => {
        server.calls.updatePost.push([id, data.body])
        if (server.fail.post) throw new ApiError('server')
        return copy(Object.assign(post(id), { text: data.body, edited: true }))
      },
      deletePost: async (id: number) => {
        server.calls.deletePost.push(id)
        if (server.fail.post) throw new ApiError('server')
        server.posts = server.posts.filter((item) => item.id !== id)
      },
      notifications: async () => ({
        data: copy(server.notifications),
        meta: { unread: server.notifications.filter((item) => !item.read).length },
      }),
      readNotifications: async () => {
        server.calls.read++
        server.notifications.forEach((item) => (item.read = true))
      },
      updateMe: async (data: { name?: string }) => {
        if ((data.name ?? '').trim().length < 2) {
          throw new ApiError('validation', { name: ['Слишком короткое имя.'] })
        }
        Object.assign(server.me!, {
          name: data.name,
          initials: data.name!.slice(0, 1).toUpperCase(),
        })
        return copy(server.me)
      },
      posts: async () => {
        server.calls.posts++
        if (server.fail.posts) throw new ApiError('network')
        return copy(server.posts)
      },
      setLike: async (id: number, liked: boolean) => {
        server.calls.like.push([id, liked])
        await server.likeGate
        if (server.fail.like) throw new ApiError('server')
        const target = post(id)
        if (target.liked !== liked) {
          target.liked = liked
          target.likes_count += liked ? 1 : -1
          target.likes_revision++
        }
        return copy(target)
      },
      createComment: async (
        postId: number,
        body: string,
        clientId: string,
        parentId: number | null,
      ) => {
        server.calls.comment.push([postId, body, clientId, parentId])
        await server.commentGate
        if (server.fail.comment) throw new ApiError('network')
        const target = post(postId)
        const existing = target.comments.find((item) => item.client_id === clientId)
        if (existing) return copy(existing)
        const answered = target.comments.find((item) => item.id === parentId) ?? null
        const comment: ApiComment = {
          id: server.nextId++,
          post_id: postId,
          parent_id: answered ? (answered.parent_id ?? answered.id) : null,
          client_id: clientId,
          author: copy(server.me!),
          reply_to: answered?.parent_id ? copy(answered.author) : null,
          text: body,
          created_at: new Date().toISOString(),
        }
        target.comments.push(comment)
        return copy(comment)
      },
      deleteComment: async (id: number) => {
        server.calls.remove.push(id)
        if (server.fail.remove) throw new ApiError('server')
        for (const item of server.posts) {
          item.comments = item.comments.filter((c) => c.id !== id && c.parent_id !== id)
        }
      },
      profile: async (username: string) => {
        const profile = server.profiles[username]
        if (!profile) throw new ApiError('notFound')
        return copy({
          ...profile,
          posts: server.posts.filter((item) => item.author.id === profile.id),
        })
      },
    },
  }
})

const user = (id: number, slug: string, ruName: string, enName: string): ApiUser => ({
  id,
  username: slug,
  name: { hy: enName, ru: ruName, en: enName },
  initials: { hy: 'X', ru: ruName.slice(0, 1), en: enName.slice(0, 1) },
  is_guest: false,
})

const ani = user(1, 'ani', 'Ани Мкртчян', 'Ani Mkrtchyan')
const narek = user(2, 'narek', 'Нарек В.', 'Narek V.')
const lilit = user(3, 'lilit', 'Лилит К.', 'Lilit K.')

const comment = (
  id: number,
  author: ApiUser,
  text: string,
  parent: number | null = null,
): ApiComment => ({
  id,
  post_id: 1,
  parent_id: parent,
  client_id: null,
  author,
  reply_to: null,
  text,
  created_at: new Date(Date.UTC(2026, 0, 1, 10, id)).toISOString(),
})

const now = () => new Date().toISOString()

const makePost = (
  id: number,
  category: ApiPost['category'],
  author: ApiUser,
  text: string,
  likes: number,
): ApiPost => ({
  id,
  category,
  topic: 'stories',
  author,
  text: { hy: text, ru: text, en: `${text} (en)` },
  pet: null,
  city: null,
  photo: null,
  created_at: new Date(Date.UTC(2026, 0, 1, 12 - id)).toISOString(),
  edited: false,
  likes_count: likes,
  likes_revision: 0,
  liked: false,
  comments: [],
})

beforeEach(async () => {
  localStorage.clear()
  document.body.innerHTML = ''
  setLocale('ru')
  await router.push('/')
  await router.isReady()

  server.me = { id: 50, username: 'guest-me', name: 'Гость 1', initials: 'Г', is_guest: true }
  server.posts = [
    {
      ...makePost(1, 'dogs', ani, 'Арчи увидел снег', 148),
      comments: [
        comment(1, narek, 'Настоящий гампр!'),
        comment(2, ani, 'Да, домой не хочет', 1),
        comment(3, lilit, 'Гампры обожают снег', 1),
        comment(4, lilit, 'Какой красавец'),
      ],
    },
    makePost(2, 'cats', narek, 'Кот плохо ест', 17),
    makePost(3, 'birds', lilit, 'Кеша здоровается', 96),
  ]
  server.profiles = {
    ani: {
      ...ani,
      city: 'Ереван',
      bio: 'Учимся вместе с Арчи',
      pets: [{ emoji: '🐕', name: 'Арчи' }],
      joined_at: '2026-05-01T00:00:00Z',
      is_me: false,
      stats: { posts: 1, comments: 1, likes_received: 148 },
      posts: [],
    },
    'guest-me': {
      ...server.me,
      city: null,
      bio: null,
      pets: [],
      joined_at: '2026-12-25T00:00:00Z',
      is_me: true,
      stats: { posts: 0, comments: 0, likes_received: 0 },
      posts: [],
    },
  }
  server.nextId = 100
  server.fail = { posts: false, like: false, comment: false, remove: false, post: false }
  server.notifications = []
  server.liveUser = null
  server.likeGate = null
  server.commentGate = null
  server.calls = {
    like: [],
    comment: [],
    remove: [],
    posts: 0,
    createPost: [],
    updatePost: [],
    deletePost: [],
    register: [],
    read: 0,
  }
  server.live = null
})

type Found = Omit<ReturnType<VueWrapper['find']>, 'exists'>

// A fresh Pinia per mount behaves like opening the site in a new tab.
const open = async (component: Component = HomePage, props = {}) => {
  const pinia = createPinia()
  const wrapper = mount(component as typeof HomePage, {
    props,
    global: { plugins: [i18n, router, pinia] },
    attachTo: document.body,
  })
  const toasts = mount(ToastHost, { global: { plugins: [i18n, pinia] } })
  await flushPromises()
  return { wrapper: wrapper as VueWrapper, toasts, post: wrapper.find('[data-test="post"]') }
}

let eventNumber = 0
const push = async <K extends keyof LiveEvents>(
  name: K,
  payload: Omit<LiveEvents[K], 'event_id'>,
  eventId = `event-${++eventNumber}`,
) => {
  server.live!.onEvent(name, { event_id: eventId, ...payload } as LiveEvents[K])
  await flushPromises()
  return eventId
}

const likeCount = (post: Found) => post.get('[data-test="like-count"]').text()
const commentCount = (post: Found) => post.get('[data-test="comment-count"]').text()
const openComments = (post: Found) => post.get('[data-test="comments-toggle"]').trigger('click')
const write = async (post: Found, text: string) => {
  await post.get('[data-test="comment-input"]').setValue(text)
  await post.get('[data-test="comment-send"]').trigger('submit')
}

// ---------------------------------------------------------------------------------------------

describe('feed', () => {
  it('shows the posts the server returns, the clinics and labelled ads', async () => {
    const { wrapper } = await open()

    expect(wrapper.get('h1').text()).toContain('Сообщество')
    expect(wrapper.findAll('[data-test="post"]')).toHaveLength(3)
    expect(wrapper.get('[data-test="post-author"]').text()).toBe('Ани Мкртчян')
    expect(wrapper.findAll('[data-test="clinic"]')).toHaveLength(demoClinics.length)

    const ads = wrapper.findAll('[data-test="ad-slot"]')
    expect(ads).toHaveLength(3)
    ads.forEach((ad) => expect(ad.text()).toContain('Реклама'))
  })

  it('explains a failed load and recovers on retry', async () => {
    server.fail.posts = true
    const { wrapper } = await open()

    expect(wrapper.findAll('[data-test="post"]')).toHaveLength(0)
    const error = wrapper.get('[data-test="posts-error"]')
    expect(error.text()).toContain('Не удалось загрузить ленту')

    server.fail.posts = false
    await error.get('button').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-test="posts-error"]').exists()).toBe(false)
    expect(wrapper.findAll('[data-test="post"]')).toHaveLength(3)
  })

  it('narrows to the chosen animal and keeps it in the address', async () => {
    const { wrapper } = await open()

    await wrapper.get('[data-category="cats"]').trigger('click')
    await flushPromises()

    expect(wrapper.findAll('[data-test="post"]')).toHaveLength(1)
    expect(wrapper.get('[data-test="post"]').text()).toContain('Кот плохо ест')
    expect(wrapper.get('[data-test="category-notice"]').text()).toContain('Кошки')
    expect(router.currentRoute.value.query.animal).toBe('cats')

    await wrapper.get('[data-category="reptiles"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-test="posts-empty"]').exists()).toBe(true)
    expect(wrapper.findAll('[data-test="clinic"]')).toHaveLength(1)
  })

  it('switches interface and content between the three languages', async () => {
    const { wrapper } = await open()

    setLocale('en')
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe(en.home.hero.title)
    expect(wrapper.get('[data-test="post-author"]').text()).toBe('Ani Mkrtchyan')
    expect(wrapper.get('[data-test="post"]').text()).toContain('Арчи увидел снег (en)')

    setLocale('hy')
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe(hy.home.hero.title)
    expect(document.documentElement.lang).toBe('hy')
  })
})

describe('likes', () => {
  it('shows the like at once and saves it on the server', async () => {
    const { post } = await open()
    const like = post.get('[data-test="like"]')

    await like.trigger('click')
    expect(likeCount(post)).toBe('149')
    expect(like.attributes('aria-pressed')).toBe('true')

    await flushPromises()
    expect(server.calls.like).toEqual([[1, true]])
    expect(likeCount(post)).toBe('149')

    await like.trigger('click')
    await flushPromises()
    expect(server.calls.like).toEqual([
      [1, true],
      [1, false],
    ])
    expect(likeCount(post)).toBe('148')
    expect(like.attributes('aria-pressed')).toBe('false')
  })

  it('takes the like back and says so when the server refuses', async () => {
    server.fail.like = true
    // Hold the request, to see what is shown while it is on its way.
    let release = () => {}
    server.likeGate = new Promise((resolve) => (release = resolve))
    const { post, toasts } = await open()

    await post.get('[data-test="like"]').trigger('click')
    expect(likeCount(post)).toBe('149')
    release()
    await flushPromises()

    expect(likeCount(post)).toBe('148')
    expect(post.get('[data-test="like"]').attributes('aria-pressed')).toBe('false')
    expect(toasts.get('[data-test="toast"]').text()).toContain('Не удалось сохранить лайк')
  })

  it('takes the like back even when nothing at all can be reached', async () => {
    const { post, toasts } = await open()
    server.fail.like = true
    server.fail.posts = true

    await post.get('[data-test="like"]').trigger('click')
    await flushPromises()

    expect(likeCount(post)).toBe('148')
    expect(post.get('[data-test="like"]').attributes('aria-pressed')).toBe('false')
    expect(toasts.findAll('[data-test="toast"]').length).toBeGreaterThan(0)
  })

  it('sends the last wish when clicked again before the first answer', async () => {
    let release!: () => void
    server.likeGate = new Promise((resolve) => (release = resolve))
    const { post } = await open()
    const like = post.get('[data-test="like"]')

    await like.trigger('click')
    await like.trigger('click')
    expect(likeCount(post)).toBe('148')
    expect(server.calls.like).toEqual([[1, true]])

    release()
    await flushPromises()

    expect(server.calls.like).toEqual([
      [1, true],
      [1, false],
    ])
    expect(likeCount(post)).toBe('148')
    expect(like.attributes('aria-pressed')).toBe('false')
    expect(server.posts[0]!.liked).toBe(false)
  })

  it("shows another person's like live, without touching the visitor's own heart", async () => {
    const { post } = await open()

    await push('post.likes', {
      post_id: 1,
      likes_count: 149,
      likes_revision: 1,
      user_id: 2,
      liked: true,
    })

    expect(likeCount(post)).toBe('149')
    expect(post.get('[data-test="like"]').attributes('aria-pressed')).toBe('false')
    // No reload was needed.
    expect(server.calls.posts).toBe(1)
  })

  it('ignores a repeated event and an out-of-date one', async () => {
    const { post } = await open()
    const base = { post_id: 1, user_id: 2, liked: true }

    const id = await push('post.likes', { ...base, likes_count: 150, likes_revision: 2 })
    // The same event delivered twice, even with different contents, is handled once.
    await push('post.likes', { ...base, likes_count: 999, likes_revision: 9 }, id)
    expect(likeCount(post)).toBe('150')

    // An older update arriving late must not overwrite the newer total.
    await push('post.likes', { ...base, likes_count: 149, likes_revision: 1 })
    expect(likeCount(post)).toBe('150')
  })

  it("follows the visitor's own like made in another tab", async () => {
    const { post } = await open()

    await push('post.likes', {
      post_id: 1,
      likes_count: 149,
      likes_revision: 1,
      user_id: 50,
      liked: true,
    })

    expect(post.get('[data-test="like"]').attributes('aria-pressed')).toBe('true')
    expect(likeCount(post)).toBe('149')
  })
})

describe('comments', () => {
  it('opens the thread; the counter covers comments and replies', async () => {
    const { post } = await open()
    await openComments(post)

    expect(post.findAll('[data-test="thread"]')).toHaveLength(2)
    expect(commentCount(post)).toBe('4')
    expect(document.activeElement).toBe(post.get('[data-test="comment-input"]').element)

    await openComments(post)
    expect(post.find('[data-test="comments"]').exists()).toBe(false)
  })

  it('shows a comment while it is being sent, then as saved', async () => {
    let release!: () => void
    server.commentGate = new Promise((resolve) => (release = resolve))
    const { post } = await open()
    await openComments(post)

    await write(post, '  Какой красивый пёс!  ')

    const own = post.get('[data-test="own-comment"]')
    expect(own.attributes('data-status')).toBe('sending')
    expect(own.text()).toContain('Какой красивый пёс!')
    expect(commentCount(post)).toBe('5')
    expect((post.get('[data-test="comment-input"]').element as HTMLInputElement).value).toBe('')

    release()
    await flushPromises()

    expect(post.findAll('[data-test="own-comment"]')).toHaveLength(1)
    expect(post.get('[data-test="own-comment"]').attributes('data-status')).toBe('saved')
    expect(server.calls.comment).toHaveLength(1)
    expect(server.calls.comment[0]!.slice(0, 2)).toEqual([1, 'Какой красивый пёс!'])
    expect(server.calls.comment[0]![2]).toMatch(/^[0-9a-f-]{36}$/)
    expect(commentCount(post)).toBe('5')
  })

  it('does not send an empty comment', async () => {
    const { post } = await open()
    await openComments(post)

    expect(post.get('[data-test="comment-send"]').attributes('disabled')).toBeDefined()
    await write(post, '   ')
    await flushPromises()

    expect(server.calls.comment).toHaveLength(0)
  })

  it('keeps an unsent comment and retries it as the same attempt', async () => {
    server.fail.comment = true
    const { post, toasts } = await open()
    await openComments(post)

    await write(post, 'Не потеряйся')
    await flushPromises()

    const failed = post.get('[data-test="own-comment"]')
    expect(failed.attributes('data-status')).toBe('failed')
    expect(failed.text()).toContain('Не отправлено')
    expect(toasts.get('[data-test="toast"]').text()).toContain('Нет связи с сервером')

    server.fail.comment = false
    await failed.get('[data-test="comment-retry"]').trigger('click')
    await flushPromises()

    expect(post.findAll('[data-test="own-comment"]')).toHaveLength(1)
    expect(post.get('[data-test="own-comment"]').attributes('data-status')).toBe('saved')
    // Same client id both times: the server cannot create two comments from one attempt.
    expect(server.calls.comment[1]![2]).toBe(server.calls.comment[0]![2])
    expect(server.posts[0]!.comments).toHaveLength(5)
  })

  it('lets the visitor drop a comment that failed to send', async () => {
    server.fail.comment = true
    const { post } = await open()
    await openComments(post)
    await write(post, 'Передумал')
    await flushPromises()

    await post.get('[data-test="own-comment"] [data-test="comment-delete"]').trigger('click')

    expect(post.findAll('[data-test="own-comment"]')).toHaveLength(0)
    expect(commentCount(post)).toBe('4')
    expect(server.calls.remove).toHaveLength(0)
  })

  it("shows another person's comment live, once", async () => {
    const { post } = await open()
    await openComments(post)
    const incoming = { ...comment(200, lilit, 'Привет из другого браузера'), created_at: now() }

    const id = await push('comment.created', { comment: incoming })
    await push('comment.created', { comment: incoming }, id)
    await push('comment.created', { comment: incoming })

    expect(post.findAll('[data-test="thread"]')).toHaveLength(3)
    expect(post.text()).toContain('Привет из другого браузера')
    expect(commentCount(post)).toBe('5')
    expect(server.calls.posts).toBe(1)
  })

  it('shows the own comment once when both the answer and the live event arrive', async () => {
    const { post } = await open()
    await openComments(post)

    await write(post, 'Один раз')
    // The live event overtakes the answer to our own request.
    const [, body, clientId] = server.calls.comment[0]!
    await push('comment.created', {
      comment: { ...comment(100, server.me!, body), client_id: clientId, created_at: now() },
    })
    await flushPromises()

    expect(post.findAll('[data-test="own-comment"]')).toHaveLength(1)
    expect(post.get('[data-test="own-comment"]').attributes('data-status')).toBe('saved')
    expect(commentCount(post)).toBe('5')
  })

  it('removes a comment deleted elsewhere, with its replies, and never brings it back', async () => {
    const { post } = await open()
    await openComments(post)

    await push('comment.deleted', { post_id: 1, comment_ids: [1, 2, 3] })

    expect(post.findAll('[data-test="thread"]')).toHaveLength(1)
    expect(commentCount(post)).toBe('1')

    // A "created" message for the deleted comment that was delayed on the way.
    await push('comment.created', { comment: comment(1, narek, 'Настоящий гампр!') })
    expect(post.findAll('[data-test="thread"]')).toHaveLength(1)
  })

  it('deletes an own comment, and puts it back if the server refuses', async () => {
    const { post, toasts } = await open()
    await openComments(post)
    await write(post, 'Удалю это')
    await flushPromises()
    const remove = () =>
      post.get('[data-test="own-comment"] [data-test="comment-delete"]').trigger('click')

    server.fail.remove = true
    await remove()
    await flushPromises()
    expect(post.findAll('[data-test="own-comment"]')).toHaveLength(1)
    expect(toasts.get('[data-test="toast"]').text()).toContain('Не удалось удалить')

    server.fail.remove = false
    await remove()
    await flushPromises()
    expect(post.findAll('[data-test="own-comment"]')).toHaveLength(0)
    expect(server.calls.remove).toEqual([100, 100])
    expect(commentCount(post)).toBe('4')
  })

  it('shows typed HTML as plain text', async () => {
    const { post } = await open()
    await openComments(post)

    await write(post, '<img src=x onerror=alert(1)>')
    await flushPromises()

    const own = post.get('[data-test="own-comment"]')
    expect(own.find('img').exists()).toBe(false)
    expect(own.text()).toContain('<img src=x onerror=alert(1)>')
  })
})

describe('replies', () => {
  const firstThread = async () => {
    const page = await open()
    await openComments(page.post)
    return { ...page, thread: page.post.get('[data-test="thread"]') }
  }
  const reply = async (thread: Found, text: string) => {
    await thread.get('[data-test="reply-input"]').setValue(text)
    await thread.get('[data-test="reply-form"]').trigger('submit')
    await flushPromises()
  }

  it('keeps replies collapsed until asked, then expands and collapses them', async () => {
    const { thread } = await firstThread()
    const toggle = thread.get('[data-test="replies-toggle"]')
    const replies = thread.get('[data-test="replies"]')

    expect(toggle.text()).toContain('Показать ответы (2)')
    expect(replies.isVisible()).toBe(false)

    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(replies.isVisible()).toBe(true)
    expect(replies.findAll('[data-test="reply-item"]')).toHaveLength(2)

    await toggle.trigger('click')
    expect(replies.isVisible()).toBe(false)
  })

  it('puts a reply under the comment it answers', async () => {
    const { post, thread } = await firstThread()

    await thread.get('[data-test="reply"]').trigger('click')
    expect(thread.get('[data-test="reply-form"]').text()).toContain('Ответ для Нарек В.')
    expect(document.activeElement).toBe(thread.get('[data-test="reply-input"]').element)
    await reply(thread, 'У нас так же!')

    expect(server.calls.comment[0]!.slice(0, 2)).toEqual([1, 'У нас так же!'])
    expect(server.calls.comment[0]![3]).toBe(1)
    const items = thread.findAll('[data-test="reply-item"]')
    expect(items).toHaveLength(3)
    expect(items.at(-1)!.text()).toContain('У нас так же!')
    expect(thread.get('[data-test="replies"]').isVisible()).toBe(true)
    expect(thread.find('[data-test="reply-form"]').exists()).toBe(false)
    expect(commentCount(post)).toBe('5')
    expect(
      post.findAll('[data-test="thread"]')[1]!.findAll('[data-test="reply-item"]'),
    ).toHaveLength(0)
  })

  it('names the person when answering a reply and stays in the same thread', async () => {
    const { thread } = await firstThread()
    await thread.get('[data-test="replies-toggle"]').trigger('click')

    await thread.get('[data-test="reply-item"] [data-test="reply"]').trigger('click')
    await reply(thread, 'Согласен')

    expect(server.calls.comment[0]![3]).toBe(2)
    const added = thread.findAll('[data-test="reply-item"]').at(-1)!
    expect(added.get('[data-test="mention"]').text()).toBe('@Ани Мкртчян')
    expect(server.posts[0]!.comments.at(-1)!.parent_id).toBe(1)
  })

  it("shows another person's reply live in the right thread", async () => {
    const { post, thread } = await firstThread()

    await push('comment.created', {
      comment: { ...comment(300, lilit, 'Ответ издалека', 1), created_at: now() },
    })

    expect(thread.get('[data-test="replies-toggle"]').text()).toContain('(3)')
    expect(commentCount(post)).toBe('5')
    await thread.get('[data-test="replies-toggle"]').trigger('click')
    expect(thread.findAll('[data-test="reply-item"]').at(-1)!.text()).toContain('Ответ издалека')
  })

  it('closes the form on Escape without sending', async () => {
    const { thread } = await firstThread()

    await thread.get('[data-test="reply"]').trigger('click')
    await thread.get('[data-test="reply-input"]').setValue('передумал')
    await thread.get('[data-test="reply-form"]').trigger('keydown', { key: 'Escape' })

    expect(thread.find('[data-test="reply-form"]').exists()).toBe(false)
    expect(server.calls.comment).toHaveLength(0)
  })
})

describe('staying in sync', () => {
  it('reloads the feed when the live connection comes back', async () => {
    const { wrapper, post } = await open()

    // Changes made while this browser was disconnected.
    server.posts[0]!.likes_count = 160
    server.posts[0]!.likes_revision = 12
    server.posts[0]!.comments.push({ ...comment(400, lilit, 'Пока вас не было'), created_at: now() })
    server.posts.unshift(makePost(4, 'dogs', lilit, 'Новый пост', 0))

    server.live!.onReconnect()
    await flushPromises()

    expect(server.calls.posts).toBe(2)
    expect(wrapper.findAll('[data-test="post"]')).toHaveLength(4)
    expect(wrapper.get('[data-test="post"]').text()).toContain('Новый пост')
    expect(likeCount(post)).toBe('160')
    expect(commentCount(post)).toBe('5')
  })

  it('renames a person everywhere when they change their name', async () => {
    const { wrapper, post } = await open()
    await openComments(post)

    await push('user.updated', { user: { ...lilit, name: 'Лилит Новая', initials: 'ЛН' } })

    expect(
      post.findAll('[data-test="thread"]')[1]!.get('[data-test="comment-author"]').text(),
    ).toBe('Лилит Новая')
    expect(wrapper.findAll('[data-test="post-author"]')[2]!.text()).toBe('Лилит Новая')
  })
})

describe('profile pages', () => {
  it("shows a person's page with their pets, stats and posts", async () => {
    const { wrapper, post } = await open(ProfilePage, { username: 'ani' })

    expect(wrapper.get('[data-test="profile-name"]').text()).toBe('Ани Мкртчян')
    expect(wrapper.get('[data-test="profile-bio"]').text()).toBe('Учимся вместе с Арчи')
    expect(wrapper.get('[data-test="profile"]').text()).toContain('148')
    expect(wrapper.text()).toContain('Арчи')
    expect(wrapper.findAll('[data-test="post"]')).toHaveLength(1)
    expect(wrapper.find('[data-test="profile-edit"]').exists()).toBe(false)

    // Posts on a profile are live too.
    await push('post.likes', {
      post_id: 1,
      likes_count: 150,
      likes_revision: 3,
      user_id: 2,
      liked: true,
    })
    expect(likeCount(post)).toBe('150')
  })

  it('links authors of posts and comments to their pages', async () => {
    const { post } = await open()
    await openComments(post)

    expect(post.get('[data-test="post-author"]').attributes('href')).toBe('/u/ani')
    expect(post.get('[data-test="comment-author"]').attributes('href')).toBe('/u/narek')
  })

  it('says so when there is no such person', async () => {
    const { wrapper } = await open(ProfilePage, { username: 'nobody' })

    expect(wrapper.get('[data-test="profile-not-found"]').text()).toContain(
      'Пользователь не найден',
    )
  })

  it('lets the visitor edit their own page and shows what the server rejects', async () => {
    const { wrapper, toasts } = await open(ProfilePage, { username: 'guest-me' })

    await wrapper.get('[data-test="profile-edit"]').trigger('click')
    const name = wrapper.get('[data-test="profile-name-input"]')
    expect((name.element as HTMLInputElement).value).toBe('Гость 1')

    await name.setValue('Я')
    await wrapper.get('[data-test="profile-form"]').trigger('submit')
    await flushPromises()
    expect(wrapper.get('[data-test="field-error"]').text()).toContain('Имя — от 2 до 40 символов')

    await name.setValue('Бен')
    await wrapper.get('[data-test="profile-bio-input"]').setValue('Люблю собак')
    await wrapper.get('[data-test="profile-form"]').trigger('submit')
    await flushPromises()

    expect(wrapper.find('[data-test="profile-form"]').exists()).toBe(false)
    expect(wrapper.get('[data-test="profile-name"]').text()).toBe('Бен')
    expect(wrapper.get('[data-test="profile-bio"]').text()).toBe('Люблю собак')
    expect(toasts.get('[data-test="toast"]').text()).toContain('Профиль сохранён')
  })
})

const notice = (id: number, type: ApiNotification['type'], read = false): ApiNotification => ({
  id,
  type,
  actor: narek,
  post_id: 1,
  comment_id: type === 'like' ? null : 1,
  excerpt: 'Настоящий гампр!',
  read,
  created_at: now(),
})

const fill = async (wrapper: VueWrapper, values: Record<string, string>) => {
  for (const [field, value] of Object.entries(values)) {
    await wrapper.get(`[data-test="auth-${field}"]`).setValue(value)
  }
  await wrapper.get('[data-test="auth-form"]').trigger('submit')
  await flushPromises()
}

describe('accounts', () => {
  const account = {
    name: 'Мариам',
    email: 'mariam@example.com',
    password: 'right-password',
    'password-confirm': 'right-password',
  }

  it('registers the guest as an account and goes to the feed', async () => {
    await router.push('/register')
    const { wrapper, toasts } = await open(AuthPage, { mode: 'register' })

    await fill(wrapper, account)

    expect(server.calls.register).toEqual([{ name: 'Мариам', email: 'mariam@example.com' }])
    expect(server.me).toMatchObject({ id: 50, is_guest: false })
    expect(localStorage.getItem('pet-am.token')).toBe('account')
    expect(router.currentRoute.value.name).toBe('home')
    expect(toasts.text()).toContain('Добро пожаловать')
  })

  it('explains what is wrong with the registration form, in the visitor\'s language', async () => {
    const { wrapper } = await open(AuthPage, { mode: 'register' })

    await fill(wrapper, { ...account, 'password-confirm': 'something-else' })
    expect(wrapper.get('[data-test="field-error"]').text()).toBe('Пароли не совпадают.')
    expect(server.calls.register).toEqual([])

    await fill(wrapper, { ...account, email: 'taken@example.com' })
    expect(wrapper.get('[data-test="field-error"]').text()).toBe('Этот e-mail уже зарегистрирован.')

    await fill(wrapper, { ...account, password: 'short', 'password-confirm': 'short' })
    expect(wrapper.get('[data-test="field-error"]').text()).toBe('Пароль — не короче 8 символов.')
    expect(server.me!.is_guest).toBe(true)
  })

  it('logs in, and refuses a wrong password without saying which part is wrong', async () => {
    await router.push('/login')
    const { wrapper } = await open(AuthPage, { mode: 'login' })

    await fill(wrapper, { email: 'mariam@example.com', password: 'wrong-password' })
    expect(wrapper.get('[data-test="auth-error"]').text()).toBe('Неверный e-mail или пароль.')
    expect(router.currentRoute.value.name).toBe('login')

    await fill(wrapper, { email: 'mariam@example.com', password: 'too-many' })
    expect(wrapper.get('[data-test="auth-error"]').text()).toContain('Слишком много попыток')

    await fill(wrapper, { email: 'mariam@example.com', password: 'right-password' })
    expect(router.currentRoute.value.name).toBe('home')
    expect(server.liveUser).toBe(60)
  })

  it('offers "log in" to a guest and "log out" to an account; logging out leaves a guest', async () => {
    const guest = await open(DefaultLayout)
    expect(guest.wrapper.find('[data-test="login-link"]').exists()).toBe(true)
    expect(guest.wrapper.find('[data-test="logout"]').exists()).toBe(false)
    guest.wrapper.unmount()

    server.me = { id: 60, username: 'mariam', name: 'Мариам', initials: 'М', is_guest: false }
    const { wrapper, toasts } = await open(DefaultLayout)
    expect(wrapper.find('[data-test="login-link"]').exists()).toBe(false)

    await wrapper.get('[data-test="logout"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-test="login-link"]').exists()).toBe(true)
    expect(wrapper.get('[data-test="my-profile"]').attributes('href')).toBe('/u/guest-new')
    expect(toasts.text()).toContain('Вы вышли')
  })

  it('reloads the feed for the new person after logging in', async () => {
    const { wrapper } = await open()
    const before = server.calls.posts
    const auth = mount(AuthPage, {
      props: { mode: 'login' },
      global: { plugins: [i18n, router, wrapper.vm.$pinia] },
    })
    await fill(auth as VueWrapper, { email: 'mariam@example.com', password: 'right-password' })

    expect(server.calls.posts).toBeGreaterThan(before)
  })
})

describe('posts', () => {
  const compose = async (wrapper: VueWrapper, text: string) => {
    await wrapper.get('[data-test="composer-input"]').setValue(text)
    await wrapper.get('[data-test="composer"]').trigger('submit')
    await flushPromises()
  }
  const texts = (wrapper: VueWrapper) =>
    wrapper.findAll('[data-test="post-text"]').map((item) => item.text())

  it('publishes a post to the top of the feed, in the chosen section', async () => {
    const { wrapper, toasts } = await open()
    await wrapper.get('[data-test="composer-category"]').setValue('cats')

    await compose(wrapper, '  Мой первый пост  ')

    expect(server.calls.createPost[0]!.slice(0, 3)).toEqual(['Мой первый пост', 'cats', 'stories'])
    expect(texts(wrapper)[0]).toBe('Мой первый пост')
    expect((wrapper.get('[data-test="composer-input"]').element as HTMLTextAreaElement).value).toBe('')
    expect(toasts.text()).toContain('Пост опубликован')
  })

  it('does not publish an empty post', async () => {
    const { wrapper } = await open()
    await compose(wrapper, '   ')
    expect(server.calls.createPost).toEqual([])
    expect(wrapper.get('[data-test="composer-send"]').attributes('disabled')).toBeDefined()
  })

  it('keeps the text when publishing fails and repeats the same attempt', async () => {
    const { wrapper, toasts } = await open()
    server.fail.post = true
    await compose(wrapper, 'Не потеряйся')

    expect((wrapper.get('[data-test="composer-input"]').element as HTMLTextAreaElement).value).toBe('Не потеряйся')
    expect(toasts.text()).toContain('Нет связи')

    server.fail.post = false
    await wrapper.get('[data-test="composer"]').trigger('submit')
    await flushPromises()

    expect(server.calls.createPost[1]![3]).toBe(server.calls.createPost[0]![3])
    expect(texts(wrapper)[0]).toBe('Не потеряйся')
  })

  it('shows the own post once when the answer and the live event both arrive', async () => {
    const { wrapper } = await open()
    await compose(wrapper, 'Один раз')
    const { liked: _liked, ...created } = server.posts[0]!
    void _liked
    await push('post.created', { post: created })

    expect(texts(wrapper).filter((text) => text === 'Один раз')).toHaveLength(1)
  })

  it("shows another person's new post live, and their edit", async () => {
    const { wrapper } = await open()
    const { liked: _liked, ...fresh } = makePost(70, 'dogs', lilit, 'Только что', 0)
    void _liked
    const eventId = await push('post.created', { post: fresh })
    await push('post.created', { post: fresh }, eventId)

    expect(texts(wrapper)[0]).toBe('Только что')
    expect(texts(wrapper).filter((text) => text === 'Только что')).toHaveLength(1)

    await push('post.updated', {
      post: { ...fresh, text: 'Исправлено', edited: true, likes_count: 999 },
    })
    expect(texts(wrapper)[0]).toBe('Исправлено')
    expect(wrapper.find('[data-test="post"]').text()).toContain('изменено')
    // Likes travel in their own messages; an edit does not overwrite them.
    expect(likeCount(wrapper.find('[data-test="post"]'))).toBe('0')
  })

  it('removes a post deleted elsewhere and never brings it back', async () => {
    const { wrapper } = await open()
    const { liked: _liked, ...first } = server.posts[0]!
    void _liked
    await push('post.deleted', { post_id: 1 })
    await push('post.created', { post: first })
    await push('comment.created', { comment: comment(90, lilit, 'поздно') })

    expect(texts(wrapper)).not.toContain('Арчи увидел снег')
  })

  it("offers editing and deleting only on the visitor's own posts", async () => {
    server.posts[0]!.author = { ...server.me! }
    const { wrapper } = await open()
    const cards = wrapper.findAll('[data-test="post"]')

    expect(cards[0]!.find('[data-test="post-owner"]').exists()).toBe(true)
    expect(cards[1]!.find('[data-test="post-owner"]').exists()).toBe(false)
  })

  it('edits an own post; a refused save keeps the form open', async () => {
    server.posts[0]!.author = { ...server.me! }
    const { post, toasts } = await open()

    await post.get('[data-test="post-edit"]').trigger('click')
    await post.get('[data-test="post-edit-input"]').setValue('Новый текст')
    server.fail.post = true
    await post.get('[data-test="post-edit-form"]').trigger('submit')
    await flushPromises()
    expect(toasts.text()).toContain('Не удалось сохранить')
    expect(post.find('[data-test="post-edit-form"]').exists()).toBe(true)

    server.fail.post = false
    await post.get('[data-test="post-edit-form"]').trigger('submit')
    await flushPromises()

    expect(server.calls.updatePost.at(-1)).toEqual([1, 'Новый текст'])
    expect(post.get('[data-test="post-text"]').text()).toBe('Новый текст')
    expect(post.text()).toContain('изменено')
  })

  it('deletes an own post only after confirmation', async () => {
    server.posts[0]!.author = { ...server.me! }
    const { wrapper, post } = await open()

    await post.get('[data-test="post-delete"]').trigger('click')
    expect(server.calls.deletePost).toEqual([])
    await post.get('[data-test="post-delete-confirm"]').trigger('click')
    await flushPromises()

    expect(server.calls.deletePost).toEqual([1])
    expect(texts(wrapper)).not.toContain('Арчи увидел снег')
  })

  it('keeps the post when the server refuses to delete it', async () => {
    server.posts[0]!.author = { ...server.me! }
    server.fail.post = true
    const { wrapper, post, toasts } = await open()

    await post.get('[data-test="post-delete"]').trigger('click')
    await post.get('[data-test="post-delete-confirm"]').trigger('click')
    await flushPromises()

    expect(texts(wrapper)).toContain('Арчи увидел снег')
    expect(toasts.text()).toContain('Не удалось удалить')
  })

  it('copies a link to the post', async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>(async () => {})
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    const { post, toasts } = await open()

    await post.get('[data-test="share"]').trigger('click')
    await flushPromises()

    expect(writeText).toHaveBeenCalledWith(`${location.origin}/p/1`)
    expect(toasts.text()).toContain('скопирована')
  })

  it('opens a post on its own page with comments, and says when there is none', async () => {
    const found = await open(PostPage, { id: '1' })
    expect(found.wrapper.get('[data-test="post-text"]').text()).toBe('Арчи увидел снег')
    expect(found.wrapper.find('[data-test="comments"]').exists()).toBe(true)

    // Deleted while it is open.
    await push('post.deleted', { post_id: 1 })
    expect(found.wrapper.find('[data-test="post"]').exists()).toBe(false)
    found.wrapper.unmount()

    const missing = await open(PostPage, { id: '999' })
    expect(missing.wrapper.find('[data-test="post-not-found"]').exists()).toBe(true)
  })

  it('tells the visitor that booking and ads are not built yet instead of ignoring the click', async () => {
    const { wrapper, toasts } = await open()
    await wrapper.get('[data-test="clinic"] button').trigger('click')
    expect(toasts.text()).toContain('появится позже')
  })
})

describe('notifications', () => {
  const bell = async () => {
    const home = await open()
    const wrapper = mount(NotificationBell, {
      global: { plugins: [i18n, router, home.wrapper.vm.$pinia] },
    })
    await flushPromises()
    return wrapper
  }
  const count = (wrapper: VueWrapper) => wrapper.find('[data-test="bell-count"]')

  it('shows how many are unread and listens on the private channel of the visitor', async () => {
    server.notifications = [notice(1, 'like'), notice(2, 'comment'), notice(3, 'reply', true)]
    const wrapper = await bell()

    expect(count(wrapper).text()).toBe('2')
    expect(server.liveUser).toBe(50)
  })

  it('adds a live notification once, even when it arrives twice', async () => {
    const wrapper = await bell()
    expect(count(wrapper).exists()).toBe(false)

    await push('notification.created', { notification: notice(7, 'reply') })
    await push('notification.created', { notification: notice(7, 'reply') })

    expect(count(wrapper).text()).toBe('1')
  })

  it('drops a notification the server withdrew, and one whose comment was deleted', async () => {
    server.notifications = [notice(1, 'like'), notice(2, 'comment'), notice(3, 'reply', true)]
    const wrapper = await bell()

    // The like was taken back.
    await push('notification.deleted', { ids: [1] })
    expect(count(wrapper).text()).toBe('1')
    // A late copy of the withdrawn one does not bring it back.
    await push('notification.created', { notification: notice(1, 'like') })
    expect(count(wrapper).text()).toBe('1')

    // The comment both remaining ones are about is deleted by its author.
    await push('comment.deleted', { post_id: 1, comment_ids: [1] })
    expect(count(wrapper).exists()).toBe(false)
  })

  it('lists them when opened and marks them as read on the server', async () => {
    server.notifications = [notice(1, 'like'), notice(2, 'reply')]
    const wrapper = await bell()

    await wrapper.get('[data-test="bell"]').trigger('click')
    await flushPromises()

    const items = wrapper.findAll('[data-test="notification"]')
    expect(items).toHaveLength(2)
    expect(items[0]!.text()).toContain('Нарек В.: лайк вашему посту')
    expect(items[1]!.text()).toContain('ответ на ваш комментарий')
    expect(items[0]!.get('a').attributes('href')).toBe('/p/1')
    expect(server.calls.read).toBe(1)
    expect(count(wrapper).exists()).toBe(false)
  })

  it('says so when there are none', async () => {
    const wrapper = await bell()
    await wrapper.get('[data-test="bell"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-test="notifications"]').text()).toContain('Уведомлений пока нет')
  })

  it('refreshes them when the live connection comes back', async () => {
    const wrapper = await bell()
    server.notifications = [notice(4, 'comment')]
    server.live!.onReconnect()
    await flushPromises()
    expect(count(wrapper).text()).toBe('1')
  })
})

describe('translations', () => {
  const keysOf = (value: unknown, prefix = ''): string[] =>
    typeof value === 'object' && value !== null
      ? Object.entries(value).flatMap(([key, child]) => keysOf(child, `${prefix}${key}.`))
      : [prefix]

  it('have the same keys in every language', () => {
    expect(locales).toEqual(['hy', 'ru', 'en'])
    expect(keysOf(hy)).toEqual(keysOf(ru))
    expect(keysOf(en)).toEqual(keysOf(ru))
  })
})
