<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useBoardsStore } from '../stores/boards'
import { useCardsStore } from '../stores/cards'
import MarkdownEditor from './MarkdownEditor.vue'
import ChecklistEditor from './ChecklistEditor.vue'
import LabelPickerPopover from './LabelPickerPopover.vue'

const props = defineProps({
  cardId: { type: Number, required: true },
})

const emit = defineEmits(['close'])

const boardsStore = useBoardsStore()
const cardsStore = useCardsStore()

// Look up the card live from the store so reactive updates (labels,
// checklist) flow into the modal without re-fetching.
const card = computed(() => {
  const board = boardsStore.currentBoard
  if (!board) return null
  for (const col of board.columns) {
    for (const c of col.cards) {
      if (c.id === props.cardId) return c
    }
  }
  return null
})

// Local draft buffers — keystrokes shouldn't slam the server.
const titleDraft = ref('')
const descDraft = ref('')
const dueDateDraft = ref('')
const labelPickerOpen = ref(false)
const titleInput = ref(null)

function loadDrafts() {
  if (!card.value) return
  titleDraft.value = card.value.title || ''
  descDraft.value = card.value.description || ''
  dueDateDraft.value = card.value.due_date || ''
}

// Re-sync drafts when the modal opens / cardId switches.
watch(
  () => props.cardId,
  () => loadDrafts(),
  { immediate: true },
)

// If the underlying card mutates from elsewhere (e.g. label attached),
// don't blow away unsaved title/description drafts. Only react to a switch.
const dirty = computed(() => {
  if (!card.value) return false
  return (
    titleDraft.value !== (card.value.title || '') ||
    descDraft.value !== (card.value.description || '') ||
    (dueDateDraft.value || null) !== (card.value.due_date || null)
  )
})

async function save() {
  if (!card.value) return
  const patch = {}
  const t = titleDraft.value.trim()
  if (t && t !== card.value.title) patch.title = t
  if (descDraft.value !== (card.value.description || '')) {
    patch.description = descDraft.value
  }
  const normalizedDue = dueDateDraft.value ? dueDateDraft.value : null
  if (normalizedDue !== (card.value.due_date || null)) {
    patch.due_date = normalizedDue
  }
  if (Object.keys(patch).length === 0) {
    emit('close')
    return
  }
  try {
    await cardsStore.update(props.cardId, patch)
    emit('close')
  } catch (_) {
    // toast surfaced by store; keep modal open so user can retry.
  }
}

async function destroy() {
  if (!confirm('delete this card? this cannot be undone.')) return
  try {
    await cardsStore.remove(props.cardId)
    emit('close')
  } catch (_) {}
}

function close() {
  emit('close')
}

function onBackdrop(e) {
  if (e.target === e.currentTarget) close()
}

function onKey(e) {
  if (e.key === 'Escape') close()
}

// Lock body scroll while modal is open and trap focus minimally
// (autofocus first input on mount).
let savedOverflow = ''
onMounted(() => {
  document.addEventListener('keydown', onKey)
  savedOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
  nextTick(() => {
    titleInput.value?.focus()
  })
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
  document.body.style.overflow = savedOverflow
})

function toggleLabelPicker() {
  labelPickerOpen.value = !labelPickerOpen.value
}
</script>

<template>
  <teleport to="body">
    <transition name="fade">
      <div
        v-if="card"
        class="modal-backdrop"
        @mousedown="onBackdrop"
        role="presentation"
      >
        <transition name="card" appear>
          <section
            class="modal-card"
            role="dialog"
            aria-modal="true"
            :aria-label="`edit card ${card.title}`"
            @mousedown.stop
          >
            <header class="modal-head">
              <div class="modal-head-left">
                <p class="lede">card</p>
                <input
                  ref="titleInput"
                  v-model="titleDraft"
                  type="text"
                  class="modal-title-input"
                  maxlength="240"
                  placeholder="card title"
                  @keydown.enter.prevent="save"
                />
              </div>
              <button class="icon-close" type="button" @click="close" aria-label="close">
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </button>
            </header>

            <div class="modal-meta">
              <label class="meta-field">
                <span class="meta-label">due date</span>
                <input
                  v-model="dueDateDraft"
                  type="date"
                  class="meta-input"
                />
              </label>

              <div class="meta-field labels-field">
                <span class="meta-label">labels</span>
                <div class="labels-row">
                  <span
                    v-for="l in (card.labels || [])"
                    :key="l.id"
                    class="modal-chip"
                    :style="{ background: `var(--${l.color})` }"
                    :title="l.name"
                  >
                    {{ l.name }}
                  </span>
                  <button
                    class="labels-trigger"
                    type="button"
                    @click="toggleLabelPicker"
                  >
                    {{ (card.labels || []).length === 0 ? '+ add label' : 'edit' }}
                  </button>
                  <LabelPickerPopover
                    v-if="labelPickerOpen"
                    :card-id="card.id"
                    @close="labelPickerOpen = false"
                  />
                </div>
              </div>
            </div>

            <div class="modal-section">
              <p class="lede">description</p>
              <MarkdownEditor v-model="descDraft" :rows="8" />
            </div>

            <div class="modal-section">
              <ChecklistEditor :card-id="card.id" />
            </div>

            <footer class="modal-foot">
              <button class="btn btn-ghost danger" type="button" @click="destroy">
                delete card
              </button>
              <div class="modal-foot-actions">
                <button class="btn btn-ghost" type="button" @click="close">cancel</button>
                <button
                  class="btn btn-primary"
                  type="button"
                  :disabled="!titleDraft.trim()"
                  @click="save"
                >
                  {{ dirty ? 'save changes' : 'done' }}
                </button>
              </div>
            </footer>
          </section>
        </transition>
      </div>
    </transition>
  </teleport>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: color-mix(in oklab, var(--ink) 55%, transparent);
  backdrop-filter: blur(2px);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  z-index: 500;
  padding: clamp(1rem, 5vh, 4rem) 1rem 2rem;
  overflow-y: auto;
}

.modal-card {
  width: 100%;
  max-width: 640px;
  background: var(--paper);
  border: 1px solid var(--rule);
  border-radius: 14px;
  box-shadow:
    0 1px 0 rgba(20, 18, 30, 0.05),
    0 18px 40px -10px rgba(20, 18, 30, 0.45);
  padding: 1.4rem 1.4rem 1.2rem;
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
  position: relative;
  overflow: visible;
}
.modal-card::before {
  content: '';
  position: absolute;
  inset: 0 0 auto 0;
  height: 6px;
  border-radius: 14px 14px 0 0;
  background: linear-gradient(90deg, var(--label-1), var(--label-4) 40%, var(--label-6) 75%, var(--label-7));
}

.modal-head {
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  padding-top: 0.4rem;
}
.modal-head-left { flex: 1; min-width: 0; }
.modal-head-left .lede { margin: 0 0 0.25rem; }

.modal-title-input {
  width: 100%;
  font-family: 'Bricolage Grotesque', sans-serif;
  font-variation-settings: 'opsz' 36, 'wght' 700;
  font-size: 1.3rem;
  letter-spacing: -0.02em;
  color: var(--ink);
  background: transparent;
  border: 1.5px solid transparent;
  padding: 0.3rem 0.5rem;
  margin: 0 -0.5rem;
  border-radius: 8px;
  outline: none;
  transition: background 140ms ease, border-color 140ms ease;
}
.modal-title-input:hover {
  background: var(--paper-2);
}
.modal-title-input:focus {
  background: var(--paper);
  border-color: var(--accent);
  box-shadow: 0 0 0 3px color-mix(in oklab, var(--accent) 18%, transparent);
}

.icon-close {
  flex: none;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  background: transparent;
  border: none;
  border-radius: 8px;
  color: var(--ink-muted);
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease;
}
.icon-close svg { width: 14px; height: 14px; }
.icon-close:hover { background: color-mix(in oklab, var(--ink) 8%, transparent); color: var(--ink); }

.modal-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem 1.4rem;
  align-items: flex-start;
}
.meta-field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  min-width: 0;
}
.meta-label {
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-size: 0.7rem;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--ink-muted);
}
.meta-input {
  font: inherit;
  font-size: 0.92rem;
  color: var(--ink);
  background: var(--paper-2);
  border: 1.5px solid var(--rule);
  padding: 0.4rem 0.55rem;
  border-radius: 8px;
  outline: none;
  transition: border-color 160ms ease, background 160ms ease;
}
.meta-input:focus {
  border-color: var(--accent);
  background: var(--paper);
  box-shadow: 0 0 0 3px color-mix(in oklab, var(--accent) 18%, transparent);
}

.labels-field { flex: 1; min-width: 200px; position: relative; }
.labels-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  align-items: center;
  position: relative;
}
.modal-chip {
  display: inline-flex;
  align-items: center;
  padding: 0.18rem 0.55rem;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 600;
  color: #1b1a26;
  max-width: 180px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.06);
}
.labels-trigger {
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.72rem;
  letter-spacing: 0.05em;
  color: var(--ink-muted);
  background: transparent;
  border: 1.5px dashed var(--rule);
  padding: 0.18rem 0.55rem;
  border-radius: 999px;
  cursor: pointer;
  transition: border-color 140ms ease, color 140ms ease;
}
.labels-trigger:hover { border-color: var(--ink-muted); color: var(--ink); }

.modal-section {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}
.modal-section .lede { margin: 0; }

.modal-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-top: 0.2rem;
  padding-top: 0.8rem;
  border-top: 1px dashed var(--rule);
}
.modal-foot-actions { display: flex; gap: 0.4rem; }
.btn-ghost.danger {
  color: var(--accent-deep);
  border-color: color-mix(in oklab, var(--accent) 35%, transparent);
}
[data-theme='dark'] .btn-ghost.danger { color: var(--accent); }
.btn-ghost.danger:hover {
  background: var(--accent-soft);
  color: var(--accent-deep);
}

/* Backdrop fade + modal-card lift transitions. */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 200ms ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.card-enter-active,
.card-leave-active {
  transition: opacity 220ms ease, transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}
.card-enter-from,
.card-leave-to {
  opacity: 0;
  transform: translateY(12px) scale(0.985);
}
</style>
