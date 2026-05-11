<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useBoardsStore } from '../stores/boards'
import { useCardsStore } from '../stores/cards'

const props = defineProps({
  cardId: { type: Number, required: true },
})

const emit = defineEmits(['close'])

const boardsStore = useBoardsStore()
const cardsStore = useCardsStore()

const COLORS = [
  'label-1',
  'label-2',
  'label-3',
  'label-4',
  'label-5',
  'label-6',
  'label-7',
  'label-8',
]

const creating = ref(false)
const newName = ref('')
const newColor = ref('label-1')
const editingId = ref(null)
const editName = ref('')
const editColor = ref('label-1')

const boardLabels = computed(() => boardsStore.currentBoard?.labels ?? [])

const cardLabelIds = computed(() => {
  const board = boardsStore.currentBoard
  if (!board) return new Set()
  for (const col of board.columns) {
    for (const c of col.cards) {
      if (c.id === props.cardId) {
        return new Set((c.labels || []).map((l) => l.id))
      }
    }
  }
  return new Set()
})

async function toggleLabel(label) {
  if (cardLabelIds.value.has(label.id)) {
    try {
      await cardsStore.detachLabel(props.cardId, label.id)
    } catch (_) {}
  } else {
    try {
      await cardsStore.attachLabel(props.cardId, label.id)
    } catch (_) {}
  }
}

function startCreate() {
  creating.value = true
  newName.value = ''
  newColor.value = 'label-1'
}

function cancelCreate() {
  creating.value = false
  newName.value = ''
}

async function submitCreate() {
  const name = newName.value.trim()
  if (!name) return
  try {
    await cardsStore.createLabel(name, newColor.value)
    creating.value = false
    newName.value = ''
  } catch (_) {}
}

function startEdit(label) {
  editingId.value = label.id
  editName.value = label.name
  editColor.value = label.color
}

function cancelEdit() {
  editingId.value = null
}

async function submitEdit(id) {
  const name = editName.value.trim()
  const patch = {}
  const original = boardLabels.value.find((l) => l.id === id)
  if (name && original && name !== original.name) patch.name = name
  if (original && editColor.value !== original.color) patch.color = editColor.value
  editingId.value = null
  if (Object.keys(patch).length === 0) return
  try {
    await cardsStore.renameLabel(id, patch)
  } catch (_) {}
}

async function destroy(id) {
  if (!confirm('delete this label from the board? it will detach from every card.')) return
  try {
    await cardsStore.deleteLabel(id)
  } catch (_) {}
}

// Close on outside click. Listen on body. Stop propagation inside the popover.
const root = ref(null)
function onDocClick(e) {
  if (!root.value) return
  if (!root.value.contains(e.target)) emit('close')
}
function onKey(e) {
  if (e.key === 'Escape') emit('close')
}
onMounted(() => {
  // Defer to avoid catching the click that opened us.
  setTimeout(() => {
    document.addEventListener('mousedown', onDocClick)
    document.addEventListener('keydown', onKey)
  }, 0)
})
onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onDocClick)
  document.removeEventListener('keydown', onKey)
})
</script>

<template>
  <div class="label-popover" ref="root" role="dialog" aria-label="label picker">
    <header class="lp-head">
      <p class="lede">labels</p>
      <button class="close" type="button" @click="emit('close')" aria-label="close">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
          <path d="M4 4l8 8M12 4l-8 8" />
        </svg>
      </button>
    </header>

    <ul class="lp-list">
      <li v-for="label in boardLabels" :key="label.id" class="lp-row">
        <template v-if="editingId === label.id">
          <input
            v-model="editName"
            class="lp-edit-input"
            type="text"
            @keydown.enter.prevent="submitEdit(label.id)"
            @keydown.esc.prevent="cancelEdit"
          />
          <div class="lp-edit-colors">
            <button
              v-for="c in COLORS"
              :key="c"
              type="button"
              :aria-label="`color ${c}`"
              :class="['lp-swatch', { active: editColor === c }]"
              :style="{ '--swatch': `var(--${c})` }"
              @click="editColor = c"
            ></button>
          </div>
          <div class="lp-edit-actions">
            <button class="btn btn-primary btn-sm" type="button" @click="submitEdit(label.id)">save</button>
            <button class="btn btn-ghost btn-sm" type="button" @click="cancelEdit">cancel</button>
          </div>
        </template>
        <template v-else>
          <label class="lp-check">
            <input
              type="checkbox"
              :checked="cardLabelIds.has(label.id)"
              @change="toggleLabel(label)"
            />
            <span class="lp-chip" :style="{ background: `var(--${label.color})` }">
              <span class="lp-chip-name">{{ label.name }}</span>
            </span>
          </label>
          <div class="lp-row-actions">
            <button class="icon-btn" type="button" @click="startEdit(label)" aria-label="rename label">
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M2 12.5L3 14l1.5-1L13 4.5 11.5 3 3 11.5z" />
                <path d="M10 4l2 2" />
              </svg>
            </button>
            <button class="icon-btn danger" type="button" @click="destroy(label.id)" aria-label="delete label">
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M3 4h10M6 4V3a1 1 0 011-1h2a1 1 0 011 1v1M5 4l.5 9a1 1 0 001 1h3a1 1 0 001-1L11 4" />
              </svg>
            </button>
          </div>
        </template>
      </li>
      <li v-if="boardLabels.length === 0" class="lp-empty">
        no labels on this board yet.
      </li>
    </ul>

    <div class="lp-create">
      <button
        v-if="!creating"
        class="lp-create-trigger"
        type="button"
        @click="startCreate"
      >
        + new label
      </button>
      <form v-else class="lp-create-form" @submit.prevent="submitCreate">
        <input
          v-model="newName"
          type="text"
          placeholder="label name…"
          class="lp-edit-input"
          autofocus
          @keydown.esc.prevent="cancelCreate"
        />
        <div class="lp-edit-colors">
          <button
            v-for="c in COLORS"
            :key="c"
            type="button"
            :aria-label="`color ${c}`"
            :class="['lp-swatch', { active: newColor === c }]"
            :style="{ '--swatch': `var(--${c})` }"
            @click="newColor = c"
          ></button>
        </div>
        <div class="lp-edit-actions">
          <button class="btn btn-primary btn-sm" type="submit">create</button>
          <button class="btn btn-ghost btn-sm" type="button" @click="cancelCreate">cancel</button>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
.label-popover {
  position: absolute;
  z-index: 200;
  width: 280px;
  background: var(--paper);
  border: 1px solid var(--rule);
  border-radius: 12px;
  box-shadow: var(--shadow-card-hover);
  padding: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.lp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}
.lp-head .lede {
  margin: 0;
}
.close {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  background: transparent;
  border: none;
  border-radius: 6px;
  color: var(--ink-muted);
  cursor: pointer;
}
.close svg { width: 12px; height: 12px; }
.close:hover { background: color-mix(in oklab, var(--ink) 8%, transparent); color: var(--ink); }

.lp-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  max-height: 260px;
  overflow-y: auto;
}
.lp-row {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.2rem 0.1rem;
}
.lp-check {
  flex: 1;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  cursor: pointer;
  min-width: 0;
}
.lp-check input[type='checkbox'] {
  accent-color: var(--accent);
  width: 14px;
  height: 14px;
}
.lp-chip {
  flex: 1;
  min-width: 0;
  display: inline-flex;
  align-items: center;
  padding: 0.25rem 0.55rem;
  border-radius: 999px;
  color: #1b1a26;
  font-size: 0.82rem;
  font-weight: 600;
  letter-spacing: -0.005em;
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.06);
}
.lp-chip-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.lp-row-actions {
  display: flex;
  gap: 0.15rem;
  flex: none;
}
.icon-btn {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  background: transparent;
  border: none;
  border-radius: 6px;
  color: var(--ink-muted);
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease;
}
.icon-btn svg { width: 13px; height: 13px; }
.icon-btn:hover { background: color-mix(in oklab, var(--ink) 8%, transparent); color: var(--ink); }
.icon-btn.danger:hover { background: var(--accent-soft); color: var(--accent-deep); }
[data-theme='dark'] .icon-btn.danger:hover { color: var(--accent); }

.lp-empty {
  color: var(--ink-faint);
  font-size: 0.85rem;
  font-style: italic;
  padding: 0.4rem 0.2rem;
}

.lp-create {
  border-top: 1px dashed var(--rule);
  padding-top: 0.6rem;
}
.lp-create-trigger {
  width: 100%;
  background: transparent;
  border: 1.5px dashed var(--rule);
  color: var(--ink-muted);
  padding: 0.45rem 0.6rem;
  border-radius: 8px;
  font-family: inherit;
  font-size: 0.85rem;
  cursor: pointer;
  transition: border-color 160ms ease, color 160ms ease;
}
.lp-create-trigger:hover {
  border-color: var(--ink-muted);
  color: var(--ink);
}
.lp-create-form {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.lp-edit-input {
  font: inherit;
  font-size: 0.9rem;
  color: var(--ink);
  background: var(--paper-2);
  border: 1.5px solid var(--rule);
  border-radius: 8px;
  padding: 0.4rem 0.55rem;
  outline: none;
  width: 100%;
}
.lp-edit-input:focus {
  border-color: var(--accent);
  background: var(--paper);
  box-shadow: 0 0 0 3px color-mix(in oklab, var(--accent) 18%, transparent);
}
.lp-edit-colors {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
}
.lp-swatch {
  width: 22px;
  height: 22px;
  border-radius: 6px;
  border: 2px solid transparent;
  background: var(--swatch);
  cursor: pointer;
  padding: 0;
  transition: transform 120ms ease, border-color 140ms ease;
}
.lp-swatch:hover { transform: translateY(-1px); }
.lp-swatch.active {
  border-color: var(--ink);
  box-shadow: 0 0 0 2px var(--paper);
}
.lp-edit-actions { display: flex; gap: 0.4rem; }
.btn-sm { padding: 0.32rem 0.65rem; font-size: 0.8rem; border-radius: 7px; }
</style>
