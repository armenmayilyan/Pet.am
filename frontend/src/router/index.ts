import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  // A new page starts at the top; Back returns to where the visitor was.
  scrollBehavior: (to, from, saved) =>
    saved ?? (to.hash ? { el: to.hash, behavior: 'smooth' } : to.path === from.path ? undefined : { top: 0 }),
  routes: [
    {
      path: '/',
      name: 'home',
      component: () => import('@/pages/HomePage.vue'),
    },
    {
      path: '/u/:username',
      name: 'profile',
      component: () => import('@/pages/ProfilePage.vue'),
      props: true,
    },
    {
      path: '/p/:id(\\d+)',
      name: 'post',
      component: () => import('@/pages/PostPage.vue'),
      props: true,
    },
    {
      path: '/login',
      name: 'login',
      component: () => import('@/pages/AuthPage.vue'),
      props: { mode: 'login' },
    },
    {
      path: '/register',
      name: 'register',
      component: () => import('@/pages/AuthPage.vue'),
      props: { mode: 'register' },
    },
    // An unknown address leads home rather than to a blank page.
    { path: '/:rest(.*)*', redirect: { name: 'home' } },
  ],
})

export default router
