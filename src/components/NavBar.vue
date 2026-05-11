<script setup>
import { useRouter, RouterLink } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useTheme } from '../composables/useTheme'

const auth = useAuthStore()
const router = useRouter()
const { theme, toggle } = useTheme()

async function logout() {
  await auth.logout()
  router.push({ name: 'login' })
}
</script>

<template>
  <header class="nav">
    <RouterLink to="/" class="brand">
      <span class="mark" aria-hidden="true">
        <span class="bar bar-1"></span>
        <span class="bar bar-2"></span>
        <span class="bar bar-3"></span>
      </span>
      <span class="brand-name">
        <span class="brand-name__main">stack</span>
        <span class="brand-name__sub">a calmer board</span>
      </span>
    </RouterLink>

    <nav class="actions">
      <button
        class="theme-toggle"
        type="button"
        :aria-label="theme === 'dark' ? 'switch to light mode' : 'switch to dark mode'"
        :aria-pressed="theme === 'dark'"
        @click="toggle"
      >
        <span class="theme-track">
          <span class="theme-thumb" :class="{ on: theme === 'dark' }">
            <!-- sun -->
            <svg class="ico sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="4.2" />
              <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M4.7 4.7l1.4 1.4M17.9 17.9l1.4 1.4M4.7 19.3l1.4-1.4M17.9 6.1l1.4-1.4" />
            </svg>
            <!-- moon -->
            <svg class="ico moon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M20.5 14.5a8.5 8.5 0 1 1-9-12 .5.5 0 0 1 .5.8 6.5 6.5 0 0 0 8.7 8.7.5.5 0 0 1 .8.5z" />
            </svg>
          </span>
        </span>
        <span class="theme-label" aria-hidden="true">{{ theme === 'dark' ? 'dark' : 'light' }}</span>
      </button>

      <template v-if="auth.isAuthenticated">
        <RouterLink
          v-if="auth.isAdmin"
          class="admin-link"
          :to="{ name: 'admin' }"
          title="admin panel"
        >
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M8 2l5 2v4c0 3.5-2.2 5.6-5 6-2.8-.4-5-2.5-5-6V4l5-2z" />
          </svg>
          admin
        </RouterLink>
        <span class="hello">
          <span class="hello-dot" :class="{ 'is-admin': auth.isAdmin }"></span>
          {{ auth.user?.email }}<span v-if="auth.isAdmin" class="role-tag">admin</span>
        </span>
        <button class="btn btn-ghost" @click="logout">sign out</button>
      </template>
      <template v-else>
        <RouterLink class="btn btn-ghost" :to="{ name: 'login' }">log in</RouterLink>
        <RouterLink class="btn btn-primary" :to="{ name: 'register' }">sign up</RouterLink>
      </template>
    </nav>
  </header>
</template>

<style scoped>
.nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.9rem clamp(1rem, 3vw, 2.25rem);
  background: color-mix(in oklab, var(--paper) 78%, transparent);
  backdrop-filter: blur(14px) saturate(1.2);
  -webkit-backdrop-filter: blur(14px) saturate(1.2);
  border-bottom: 1px solid var(--rule);
  position: sticky;
  top: 0;
  z-index: 20;
  box-shadow: var(--shadow-nav);
}

/* Brand mark = mini kanban */
.brand {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  text-decoration: none;
  color: var(--ink);
  border: none;
}
.mark {
  width: 32px;
  height: 32px;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 3px;
  padding: 4px;
  border-radius: 8px;
  background: var(--ink);
  transform: rotate(-4deg);
  transition: transform 300ms cubic-bezier(.2,.9,.2,1.2);
}
[data-theme='dark'] .mark { background: var(--paper); }
.brand:hover .mark { transform: rotate(4deg) scale(1.06); }
.mark .bar {
  border-radius: 2px;
  background: var(--paper);
}
[data-theme='dark'] .mark .bar { background: var(--bg); }
.bar-1 { height: 70%; align-self: start; }
.bar-2 { height: 90%; align-self: start; }
.bar-3 { height: 50%; align-self: start; }

.brand-name {
  display: flex;
  flex-direction: column;
  line-height: 1;
}
.brand-name__main {
  font-family: 'Bricolage Grotesque', sans-serif;
  font-variation-settings: "opsz" 24, "wght" 800;
  font-size: 1.25rem;
  letter-spacing: -0.04em;
}
.brand-name__sub {
  margin-top: 2px;
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.6rem;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  color: var(--ink-muted);
}

.actions {
  display: flex;
  align-items: center;
  gap: 0.55rem;
}
.hello {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  color: var(--ink-muted);
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.78rem;
  letter-spacing: 0.04em;
  padding: 0.4rem 0.65rem;
  border-radius: 999px;
  background: var(--column);
  border: 1px solid var(--column-edge);
}
.hello-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--good);
  box-shadow: 0 0 0 3px color-mix(in oklab, var(--good) 25%, transparent);
}
.hello-dot.is-admin {
  background: var(--accent);
  box-shadow: 0 0 0 3px color-mix(in oklab, var(--accent) 25%, transparent);
}
.role-tag {
  margin-left: 0.5rem;
  font-size: 0.62rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--accent-deep);
  background: var(--accent-soft);
  padding: 0.05rem 0.4rem;
  border-radius: 999px;
}
[data-theme='dark'] .role-tag { color: var(--accent); }

.admin-link {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.75rem;
  letter-spacing: 0.06em;
  color: var(--accent-deep);
  background: var(--accent-soft);
  padding: 0.4rem 0.7rem;
  border-radius: 999px;
  border: 1px solid color-mix(in oklab, var(--accent) 35%, transparent);
  text-decoration: none;
  transition: transform 140ms ease, box-shadow 200ms ease;
}
[data-theme='dark'] .admin-link { color: var(--accent); }
.admin-link svg { width: 12px; height: 12px; }
.admin-link:hover {
  transform: translateY(-1px);
  box-shadow: 0 0 0 3px color-mix(in oklab, var(--accent) 18%, transparent);
}
.admin-link.router-link-active {
  background: var(--accent);
  color: white;
  border-color: var(--accent);
}
[data-theme='dark'] .admin-link.router-link-active { color: var(--bg); }

/* ----------- Theme toggle ----------- */
.theme-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  border: 1px solid var(--rule);
  background: var(--paper);
  padding: 0.35rem 0.55rem 0.35rem 0.4rem;
  border-radius: 999px;
  cursor: pointer;
  font: inherit;
  color: var(--ink-soft);
  transition: border-color 200ms ease, transform 160ms ease;
}
.theme-toggle:hover { border-color: var(--ink-muted); transform: translateY(-1px); }
.theme-toggle:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

.theme-track {
  position: relative;
  width: 46px;
  height: 24px;
  border-radius: 999px;
  background: linear-gradient(135deg, #ffd7a8, #ffb2c5);
  overflow: hidden;
  transition: background 360ms ease;
}
[data-theme='dark'] .theme-track {
  background: linear-gradient(135deg, #1f2748, #3a2c5e);
}
/* tiny stars in dark mode */
[data-theme='dark'] .theme-track::after {
  content: '';
  position: absolute;
  inset: 0;
  background:
    radial-gradient(1px 1px at 8px 6px, #fff 99%, transparent),
    radial-gradient(1px 1px at 32px 14px, #fff 99%, transparent),
    radial-gradient(1px 1px at 16px 18px, #fff 99%, transparent);
  opacity: 0.85;
}
.theme-thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--paper);
  color: #c98a2b;
  display: grid;
  place-items: center;
  box-shadow: 0 2px 4px rgba(0,0,0,0.25);
  transition: transform 360ms cubic-bezier(.4,1.6,.4,1), color 220ms ease;
}
.theme-thumb.on {
  transform: translateX(22px);
  color: #cdd1f0;
}
.theme-thumb .ico {
  position: absolute;
  width: 13px;
  height: 13px;
  transition: opacity 240ms ease, transform 320ms ease;
}
.theme-thumb .sun { opacity: 1; transform: rotate(0deg) scale(1); }
.theme-thumb .moon { opacity: 0; transform: rotate(-90deg) scale(0.6); }
.theme-thumb.on .sun { opacity: 0; transform: rotate(90deg) scale(0.6); }
.theme-thumb.on .moon { opacity: 1; transform: rotate(0deg) scale(1); }

.theme-label {
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.7rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--ink-muted);
  padding-right: 0.2rem;
}

@media (max-width: 560px) {
  .hello { display: none; }
  .brand-name__sub { display: none; }
  .theme-label { display: none; }
}
</style>
