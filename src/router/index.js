import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const routes = [
  { path: '/', redirect: { name: 'boards' } },
  { path: '/login', name: 'login', component: () => import('../views/Login.vue'), meta: { guest: true } },
  { path: '/register', name: 'register', component: () => import('../views/Register.vue'), meta: { guest: true } },
  {
    path: '/boards',
    name: 'boards',
    component: () => import('../views/Boards.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/boards/:id',
    name: 'board',
    component: () => import('../views/Board.vue'),
    meta: { requiresAuth: true },
    props: true,
  },
  {
    path: '/admin',
    name: 'admin',
    component: () => import('../views/Admin.vue'),
    meta: { requiresAuth: true, requiresAdmin: true },
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach((to) => {
  const auth = useAuthStore()
  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { name: 'login' }
  }
  if (to.meta.requiresAdmin && !auth.isAdmin) {
    return { name: 'boards' }
  }
  if (to.meta.guest && auth.isAuthenticated) {
    return { name: 'boards' }
  }
})

export default router
