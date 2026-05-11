<script setup>
import { useToast } from '../composables/useToast'

const { toasts, dismiss } = useToast()
</script>

<template>
  <div class="toast-host" aria-live="polite" aria-atomic="false">
    <transition-group name="fade" tag="div" class="toast-stack">
      <div
        v-for="t in toasts"
        :key="t.id"
        class="toast"
        :class="[`toast--${t.kind}`]"
        role="status"
      >
        <span class="toast-icon" aria-hidden="true">
          <svg
            v-if="t.kind === 'success'"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M3 8.5l3 3 7-7.5" />
          </svg>
          <svg
            v-else
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <circle cx="8" cy="8" r="6.5" />
            <path d="M8 5v3.5M8 11v.01" />
          </svg>
        </span>
        <span class="toast-message">{{ t.message }}</span>
        <button
          class="toast-close"
          type="button"
          aria-label="dismiss"
          @click="dismiss(t.id)"
        >
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>
      </div>
    </transition-group>
  </div>
</template>

<style scoped>
.toast-host {
  position: fixed;
  right: clamp(0.75rem, 2vw, 1.5rem);
  bottom: clamp(0.75rem, 2vw, 1.5rem);
  z-index: 1000;
  pointer-events: none;
}
.toast-stack {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  align-items: flex-end;
}

.toast {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  min-width: 220px;
  max-width: min(380px, 90vw);
  padding: 0.55rem 0.65rem 0.55rem 0.7rem;
  border-radius: 10px;
  background: var(--paper);
  border: 1px solid var(--rule);
  box-shadow: var(--shadow-card-hover);
  font-family: 'Bricolage Grotesque', sans-serif;
  font-size: 0.92rem;
  color: var(--ink);
  position: relative;
  overflow: hidden;
}
/* Left accent stripe per kind */
.toast::before {
  content: '';
  position: absolute;
  inset: 0 auto 0 0;
  width: 4px;
  border-radius: 10px 0 0 10px;
  background: var(--ink-muted);
}
.toast--success::before { background: var(--good); }
.toast--error::before { background: var(--accent); }

.toast-icon {
  flex: none;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 6px;
  margin-left: 0.15rem;
}
.toast-icon svg { width: 13px; height: 13px; }
.toast--success .toast-icon {
  background: var(--good-soft);
  color: var(--good);
}
.toast--error .toast-icon {
  background: var(--accent-soft);
  color: var(--accent-deep);
}
[data-theme='dark'] .toast--error .toast-icon { color: var(--accent); }

.toast-message {
  flex: 1;
  line-height: 1.3;
  word-break: break-word;
}

.toast-close {
  flex: none;
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  background: transparent;
  border: none;
  border-radius: 6px;
  color: var(--ink-muted);
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease;
}
.toast-close svg { width: 12px; height: 12px; }
.toast-close:hover {
  background: color-mix(in oklab, var(--ink) 8%, transparent);
  color: var(--ink);
}

/* Reuse the shipped `fade` transition feel, adapted for toasts (slide in from right). */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 220ms ease, transform 220ms ease;
}
.fade-enter-from {
  opacity: 0;
  transform: translateX(12px);
}
.fade-leave-to {
  opacity: 0;
  transform: translateX(12px);
}
.fade-move {
  transition: transform 220ms ease;
}
</style>
