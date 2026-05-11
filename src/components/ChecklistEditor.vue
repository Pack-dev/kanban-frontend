<script setup>
import { ref, computed } from 'vue'
import draggable from 'vuedraggable'
import { useBoardsStore } from '../stores/boards'
import { useCardsStore } from '../stores/cards'

const props = defineProps({
  cardId: { type: Number, required: true },
})

const boardsStore = useBoardsStore()
const cardsStore = useCardsStore()

const newText = ref('')

const items = computed(() => {
  const board = boardsStore.currentBoard
  if (!board) return []
  for (const col of board.columns) {
    for (const c of col.cards) {
      if (c.id === props.cardId) return c.checklist || []
    }
  }
  return []
})

const total = computed(() => items.value.length)
const done = computed(() => items.value.filter((i) => i.done === 1).length)

async function toggle(item) {
  // Spec: `done` is integer 0/1 on the wire, not bool.
  const next = item.done === 1 ? 0 : 1
  try {
    await cardsStore.updateChecklistItem(item.id, { done: next })
  } catch (_) {}
}

// Debounced text edit: commit on blur or Enter.
function commitText(item, newValue) {
  const v = (newValue ?? '').trim()
  if (!v) return
  if (v === item.text) return
  cardsStore.updateChecklistItem(item.id, { text: v }).catch(() => {})
}

async function removeItem(id) {
  try {
    await cardsStore.removeChecklistItem(id)
  } catch (_) {}
}

async function submitNew() {
  const text = newText.value.trim()
  if (!text) return
  try {
    await cardsStore.createChecklistItem(props.cardId, text)
    newText.value = ''
  } catch (_) {}
}

// Reorder via vuedraggable.
async function onChange(evt) {
  if (!evt.moved) return
  const moved = evt.moved.element
  const newIndex = evt.moved.newIndex
  const others = items.value.filter((i) => i.id !== moved.id)
  let newPos
  if (others.length === 0) newPos = 1
  else if (newIndex <= 0) newPos = others[0].position - 1
  else if (newIndex >= others.length) newPos = others[others.length - 1].position + 1
  else newPos = (others[newIndex - 1].position + others[newIndex].position) / 2
  try {
    await cardsStore.updateChecklistItem(moved.id, { position: newPos })
  } catch (_) {}
}
</script>

<template>
  <div class="checklist">
    <div class="checklist-head">
      <p class="lede">checklist</p>
      <span v-if="total > 0" class="checklist-progress">{{ done }}/{{ total }}</span>
    </div>

    <draggable
      v-if="items.length > 0"
      :model-value="items"
      @update:model-value="(v) => v"
      item-key="id"
      handle=".drag-handle"
      :animation="160"
      ghost-class="cl-ghost"
      @change="onChange"
      class="cl-list"
    >
      <template #item="{ element }">
        <div class="cl-row">
          <button class="drag-handle" type="button" aria-label="drag to reorder" tabindex="-1">
            <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <circle cx="5" cy="4" r="1.2" />
              <circle cx="5" cy="8" r="1.2" />
              <circle cx="5" cy="12" r="1.2" />
              <circle cx="11" cy="4" r="1.2" />
              <circle cx="11" cy="8" r="1.2" />
              <circle cx="11" cy="12" r="1.2" />
            </svg>
          </button>
          <input
            type="checkbox"
            class="cl-check"
            :checked="element.done === 1"
            @change="toggle(element)"
          />
          <div class="cl-text-wrap" :class="{ 'is-done': element.done === 1 }">
            <input
              type="text"
              class="cl-text"
              :value="element.text"
              @blur="(e) => commitText(element, e.target.value)"
              @keydown.enter.prevent="(e) => { commitText(element, e.target.value); e.target.blur() }"
            />
          </div>
          <button class="cl-delete" type="button" @click="removeItem(element.id)" aria-label="delete item">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </div>
      </template>
    </draggable>

    <form class="cl-add" @submit.prevent="submitNew">
      <input
        v-model="newText"
        type="text"
        placeholder="add an item…"
        class="cl-add-input"
      />
      <button class="btn btn-ghost btn-sm" type="submit" :disabled="!newText.trim()">add</button>
    </form>
  </div>
</template>

<style scoped>
.checklist {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.checklist-head {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  justify-content: space-between;
}
.checklist-head .lede { margin: 0; }
.checklist-progress {
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-size: 0.72rem;
  color: var(--ink-muted);
  background: var(--paper-2);
  padding: 0.1rem 0.5rem;
  border-radius: 999px;
  border: 1px solid var(--rule);
}

.cl-list {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}
.cl-row {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.25rem 0.3rem;
  border-radius: 8px;
  background: transparent;
  transition: background 140ms ease;
}
.cl-row:hover { background: color-mix(in oklab, var(--ink) 4%, transparent); }

.drag-handle {
  display: grid;
  place-items: center;
  width: 18px;
  height: 24px;
  background: transparent;
  border: none;
  color: var(--ink-faint);
  cursor: grab;
  padding: 0;
}
.drag-handle:active { cursor: grabbing; }
.drag-handle svg { width: 12px; height: 14px; }

.cl-check {
  width: 16px;
  height: 16px;
  accent-color: var(--accent);
  cursor: pointer;
}

.cl-text {
  flex: 1;
  width: 100%;
  font: inherit;
  font-size: 0.92rem;
  color: var(--ink);
  background: transparent;
  border: 1px solid transparent;
  padding: 0.3rem 0.45rem;
  border-radius: 7px;
  outline: none;
  transition: background 140ms ease, border-color 140ms ease, color 220ms ease-out;
}
.cl-text:hover {
  background: var(--paper-2);
}
.cl-text:focus {
  background: var(--paper);
  border-color: var(--accent);
  box-shadow: 0 0 0 3px color-mix(in oklab, var(--accent) 18%, transparent);
}
/* Strike-through with animated left-to-right line draw.
   We use a positioned wrapper (.cl-text-wrap) over the input, so the input
   itself remains untouched while a pseudo-element draws the line. */
.cl-text-wrap {
  position: relative;
  flex: 1;
  display: flex;
  align-items: center;
}
.cl-text-wrap::after {
  content: '';
  position: absolute;
  left: 0.5rem;
  right: 0.5rem;
  top: 50%;
  height: 1.5px;
  background: color-mix(in oklab, var(--ink) 50%, transparent);
  transform: scaleX(0);
  transform-origin: left center;
  pointer-events: none;
  transition: transform 220ms ease-out;
}
.cl-text-wrap.is-done::after {
  transform: scaleX(1);
}
.cl-text-wrap.is-done .cl-text {
  color: var(--ink-muted);
  transition: color 220ms ease-out;
}
/* When the row regains focus or is unchecked, the line retracts smoothly. */
.cl-text-wrap:not(.is-done) .cl-text {
  color: var(--ink);
}

.cl-delete {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  background: transparent;
  border: none;
  border-radius: 6px;
  color: var(--ink-faint);
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease, opacity 140ms ease;
  opacity: 0;
}
.cl-row:hover .cl-delete { opacity: 1; }
.cl-delete svg { width: 11px; height: 11px; }
.cl-delete:hover {
  background: var(--accent-soft);
  color: var(--accent-deep);
}
[data-theme='dark'] .cl-delete:hover { color: var(--accent); }

.cl-ghost {
  opacity: 0.4;
  background: var(--paper-2);
}

.cl-add {
  display: flex;
  gap: 0.4rem;
  align-items: center;
}
.cl-add-input {
  flex: 1;
  font: inherit;
  font-size: 0.9rem;
  color: var(--ink);
  background: var(--paper-2);
  border: 1.5px solid var(--rule);
  padding: 0.4rem 0.55rem;
  border-radius: 8px;
  outline: none;
  transition: border-color 160ms ease, background 160ms ease;
}
.cl-add-input:focus {
  border-color: var(--accent);
  background: var(--paper);
  box-shadow: 0 0 0 3px color-mix(in oklab, var(--accent) 18%, transparent);
}
.btn-sm { padding: 0.35rem 0.7rem; font-size: 0.82rem; border-radius: 7px; }

@media (prefers-reduced-motion: reduce) {
  .cl-text-wrap::after,
  .cl-text,
  .cl-row,
  .cl-add-input {
    transition: none !important;
  }
}
</style>
