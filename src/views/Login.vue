<script setup>
import { ref } from 'vue'
import { useRouter, RouterLink } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const email = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)

const auth = useAuthStore()
const router = useRouter()

async function submit() {
  error.value = ''
  loading.value = true
  try {
    await auth.login(email.value, password.value)
    router.push({ name: 'boards' })
  } catch (e) {
    error.value = e?.response?.data?.error || 'could not log in'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <section class="auth-card">
    <p class="lede">step one</p>
    <h1>welcome back.</h1>

    <form @submit.prevent="submit" class="form">
      <label>
        <span>email</span>
        <input v-model="email" type="email" required autocomplete="email" />
      </label>
      <label>
        <span>password</span>
        <input v-model="password" type="password" required autocomplete="current-password" />
      </label>

      <p v-if="error" class="form-error">{{ error }}</p>

      <button class="btn btn-primary btn-block" type="submit" :disabled="loading">
        {{ loading ? 'logging in…' : 'log in' }}
      </button>
    </form>

    <p class="alt">
      new here?
      <RouterLink :to="{ name: 'register' }">create an account</RouterLink>
    </p>
  </section>
</template>
