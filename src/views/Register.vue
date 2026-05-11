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
  if (password.value.length < 6) {
    error.value = 'password must be at least 6 characters'
    return
  }
  loading.value = true
  try {
    await auth.register(email.value, password.value)
    router.push({ name: 'boards' })
  } catch (e) {
    error.value = e?.response?.data?.error || 'could not sign up'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <section class="auth-card">
    <p class="lede">new here</p>
    <h1>make a board.</h1>

    <form @submit.prevent="submit" class="form">
      <label>
        <span>email</span>
        <input v-model="email" type="email" required autocomplete="email" />
      </label>
      <label>
        <span>password</span>
        <input v-model="password" type="password" required autocomplete="new-password" minlength="6" />
        <small>at least 6 characters</small>
      </label>

      <p v-if="error" class="form-error">{{ error }}</p>

      <button class="btn btn-primary btn-block" type="submit" :disabled="loading">
        {{ loading ? 'creating…' : 'create account' }}
      </button>
    </form>

    <p class="alt">
      already have one?
      <RouterLink :to="{ name: 'login' }">log in</RouterLink>
    </p>
  </section>
</template>
