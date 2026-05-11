<script setup>
import NavBar from './components/NavBar.vue'
import ToastHost from './components/ToastHost.vue'
// Ensure theme is initialized as soon as the app loads.
import { useTheme } from './composables/useTheme'
useTheme()
</script>

<template>
  <div class="app-shell">
    <NavBar />
    <main class="page">
      <router-view v-slot="{ Component }">
        <transition name="fade" mode="out-in">
          <component :is="Component" />
        </transition>
      </router-view>
    </main>
    <footer class="footprint" aria-hidden="true">
      <span class="footprint-rule"></span>
      <span class="footprint-text">stack · v1 · move things from left to right</span>
      <span class="footprint-rule"></span>
    </footer>
    <ToastHost />
  </div>
</template>

<style scoped>
.app-shell {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}
.page {
  flex: 1;
  width: 100%;
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 220ms ease, transform 220ms ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateY(6px);
}

.footprint {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 1.5rem clamp(1rem, 3vw, 2.5rem) 2rem;
  max-width: 1180px;
  margin: 0 auto;
  width: 100%;
}
.footprint-rule {
  flex: 1;
  height: 1px;
  background: var(--rule);
}
.footprint-text {
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.66rem;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--ink-faint);
}
</style>
