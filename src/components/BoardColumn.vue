<script setup>
import { ref, computed } from 'vue'
import draggable from 'vuedraggable'
import CardItem from './CardItem.vue'
import { useBoardsStore } from '../stores/boards'
import { useCardsStore } from '../stores/cards'

const props = defineProps({
  column: { type: Object, required: true },
  query: { type: String, default: '' },
})

const emit = defineEmits(['openCard'])

const isFiltering = computed(() => props.query.trim().length > 0)

function isVisible(card) {
  const q = props.query.trim().toLowerCase()
  if (!q) return true
  const hay = `${card.title || ''} ${card.description || ''}`.toLowerCase()
  return hay.includes(q)
}

const visibleMatchCount = computed(() => {
  if (!isFiltering.value) return props.column.cards.length
  return props.column.cards.filter(isVisible).length
})

const boardsStore = useBoardsStore()
const cardsStore = useCardsStore()

const renaming = ref(false)
const renameValue = ref('')
const menuOpen = ref(false)
const addingCard = ref(false)
const newCardTitle = ref('')

function startRename() {
  renameValue.value = props.column.name
  renaming.value = true
  menuOpen.value = false
}

async function commitRename() {
  if (!renaming.value) return
  const name = renameValue.value.trim()
  renaming.value = false
  if (!name || name === props.column.name) return
  try {
    await boardsStore.renameColumn(props.column.id, name)
  } catch (_) {
    // toast handled in store
  }
}

function cancelRename() {
  renaming.value = false
  renameValue.value = ''
}

async function confirmDelete() {
  menuOpen.value = false
  if (!confirm(`Delete column "${props.column.name}" and all its cards?`)) return
  try {
    await boardsStore.removeColumn(props.column.id)
  } catch (_) {
    // toast handled in store
  }
}

function toggleMenu() {
  menuOpen.value = !menuOpen.value
}

function startAddCard() {
  newCardTitle.value = ''
  addingCard.value = true
}

async function submitAddCard() {
  const title = newCardTitle.value.trim()
  if (!title) {
    addingCard.value = false
    return
  }
  const cards = props.column.cards
  const nextPos =
    cards.length === 0 ? 1 : Math.max(...cards.map((c) => c.position)) + 1
  try {
    await cardsStore.create(props.column.id, title, nextPos)
    newCardTitle.value = ''
  } catch (_) {
    // toast handled in store
  }
}

function cancelAddCard() {
  addingCard.value = false
  newCardTitle.value = ''
}

// Drag handler. vuedraggable emits a `change` event with one of:
//   { added: { element, newIndex } }
//   { removed: { element, oldIndex } }
//   { moved: { element, newIndex, oldIndex } }
// `added` and `moved` both indicate this column gained or rearranged a card.
async function onCardChange(evt) {
  if (evt.added) {
    const card = evt.added.element
    const newIndex = evt.added.newIndex
    const newPos = computePosition(newIndex, card.id)
    try {
      // Cross-column move.
      await cardsStore.move(card.id, props.column.id, newPos)
    } catch (_) {
      // store handles rollback + toast; reload the board to re-sync.
      try {
        if (boardsStore.currentBoard?.id) await boardsStore.open(boardsStore.currentBoard.id)
      } catch (_) {}
    }
  } else if (evt.moved) {
    const card = evt.moved.element
    const newIndex = evt.moved.newIndex
    const newPos = computePosition(newIndex, card.id)
    try {
      await cardsStore.update(card.id, { position: newPos })
    } catch (_) {
      try {
        if (boardsStore.currentBoard?.id) await boardsStore.open(boardsStore.currentBoard.id)
      } catch (_) {}
    }
  }
  // `removed` doesn't need a server call — the matching column's `added`
  // event already performs the cross-column PUT.
}

// Midpoint position calculation, ignoring the moved card itself.
function computePosition(newIndex, movedId) {
  const others = props.column.cards.filter((c) => c.id !== movedId)
  if (others.length === 0) return 1
  if (newIndex <= 0) {
    return others[0].position - 1
  }
  if (newIndex >= others.length) {
    return others[others.length - 1].position + 1
  }
  const prev = others[newIndex - 1].position
  const next = others[newIndex].position
  return (prev + next) / 2
}
</script>

<template>
  <section class="column">
    <header class="column-head">
      <div class="column-title" v-if="!renaming" @dblclick="startRename">
        <span class="col-name">{{ column.name }}</span>
        <span class="col-count">{{ column.cards.length }}</span>
      </div>
      <input
        v-else
        v-model="renameValue"
        class="rename-input"
        type="text"
        @keydown.enter.prevent="commitRename"
        @keydown.esc.prevent="cancelRename"
        @blur="commitRename"
        autofocus
      />
      <div class="column-menu-wrap">
        <button class="menu-btn" type="button" :aria-label="`column ${column.name} menu`" @click="toggleMenu">
          <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <circle cx="3" cy="8" r="1.5" />
            <circle cx="8" cy="8" r="1.5" />
            <circle cx="13" cy="8" r="1.5" />
          </svg>
        </button>
        <div v-if="menuOpen" class="column-menu" @click.stop>
          <button type="button" @click="startRename">rename</button>
          <button type="button" class="danger" @click="confirmDelete">delete column</button>
        </div>
      </div>
    </header>

    <draggable
      :list="column.cards"
      :group="{ name: 'cards' }"
      item-key="id"
      class="card-list"
      ghost-class="drag-ghost"
      drag-class="dragging"
      animation="160"
      :disabled="isFiltering"
      @change="onCardChange"
    >
      <template #item="{ element }">
        <CardItem
          v-show="isVisible(element)"
          :card="element"
          @open="(id) => emit('openCard', id)"
        />
      </template>
    </draggable>

    <div
      v-if="!isFiltering && column.cards.length === 0 && !addingCard"
      class="empty-card-slot"
      role="button"
      tabindex="0"
      @click="startAddCard"
      @keydown.enter.prevent="startAddCard"
      @keydown.space.prevent="startAddCard"
    >
      <span class="empty-card-plus" aria-hidden="true">+</span>
      <span>add a card</span>
    </div>
    <p
      v-else-if="isFiltering && visibleMatchCount === 0 && column.cards.length > 0"
      class="empty-filter-note"
    >
      no matches in this column
    </p>

    <div class="column-foot">
      <form v-if="addingCard" class="add-card" @submit.prevent="submitAddCard">
        <textarea
          v-model="newCardTitle"
          class="add-card-input"
          rows="2"
          placeholder="card title…"
          @keydown.enter.exact.prevent="submitAddCard"
          @keydown.esc.prevent="cancelAddCard"
          autofocus
        ></textarea>
        <div class="add-card-actions">
          <button type="submit" class="btn btn-primary btn-sm">add card</button>
          <button type="button" class="btn btn-ghost btn-sm" @click="cancelAddCard">close</button>
        </div>
      </form>
      <button v-else class="add-card-trigger" type="button" @click="startAddCard">
        + add a card
      </button>
    </div>
  </section>
</template>

<style scoped>
.column {
  flex: 0 0 300px;
  display: flex;
  flex-direction: column;
  background: var(--column);
  border: 1px solid var(--column-edge);
  border-radius: 14px;
  padding: 0.75rem 0.75rem 0.85rem;
  max-height: calc(100vh - 200px);
  min-height: 200px;
}

.column-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
  padding: 0.15rem 0.35rem 0.75rem;
  border-bottom: 1px dashed var(--rule);
  margin-bottom: 0.7rem;
}
.column-title {
  display: inline-flex;
  align-items: baseline;
  gap: 0.55rem;
  min-width: 0;
  flex: 1;
  cursor: text;
}
.col-name {
  font-family: 'Bricolage Grotesque', sans-serif;
  font-variation-settings: "opsz" 24, "wght" 700;
  font-size: 1rem;
  color: var(--ink);
  letter-spacing: -0.01em;
  word-break: break-word;
}
.col-count {
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.72rem;
  color: var(--ink-muted);
  background: var(--paper-2);
  padding: 0.1rem 0.45rem;
  border-radius: 999px;
  border: 1px solid var(--rule);
}

.rename-input {
  font-family: inherit;
  font-size: 1rem;
  font-weight: 700;
  color: var(--ink);
  background: var(--paper);
  border: 1.5px solid var(--accent);
  padding: 0.3rem 0.5rem;
  border-radius: 8px;
  flex: 1;
  outline: none;
  box-shadow: 0 0 0 3px color-mix(in oklab, var(--accent) 18%, transparent);
}

.column-menu-wrap { position: relative; }
.menu-btn {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border: none;
  background: transparent;
  border-radius: 8px;
  color: var(--ink-muted);
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease;
}
.menu-btn svg { width: 16px; height: 16px; }
.menu-btn:hover { background: color-mix(in oklab, var(--ink) 8%, transparent); color: var(--ink); }

.column-menu {
  position: absolute;
  right: 0;
  top: 36px;
  background: var(--paper);
  border: 1px solid var(--rule);
  border-radius: 10px;
  box-shadow: var(--shadow-card-hover);
  display: flex;
  flex-direction: column;
  min-width: 160px;
  z-index: 5;
  overflow: hidden;
}
.column-menu button {
  text-align: left;
  background: transparent;
  border: none;
  font: inherit;
  color: var(--ink-soft);
  padding: 0.5rem 0.8rem;
  cursor: pointer;
  transition: background 120ms ease, color 120ms ease;
}
.column-menu button:hover { background: var(--paper-2); color: var(--ink); }
.column-menu button.danger { color: var(--accent-deep); }
[data-theme='dark'] .column-menu button.danger { color: var(--accent); }
.column-menu button.danger:hover {
  background: var(--accent-soft);
}

.card-list {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  padding: 0.1rem 0.1rem 0.4rem;
  min-height: 40px;
}

.drag-ghost {
  opacity: 0.5;
  box-shadow: var(--shadow-card-hover);
  background: var(--paper-2);
}
.dragging {
  transform: rotate(1deg);
}

/* ---------- Card add/remove animation (transition-group name="card") ---------- */
.card-enter-active {
  transition: transform 200ms ease-out, opacity 200ms ease-out;
}
.card-leave-active {
  transition: transform 180ms ease-in, opacity 180ms ease-in;
  position: absolute; /* let siblings collapse smoothly while leaving */
  width: calc(100% - 0.2rem);
}
.card-enter-from {
  opacity: 0;
  transform: translateY(-6px) scale(0.98);
}
.card-leave-to {
  opacity: 0;
  transform: translateY(2px) scale(0.96);
}
.card-move {
  transition: transform 200ms ease;
}

@media (prefers-reduced-motion: reduce) {
  .card-enter-active,
  .card-leave-active,
  .card-move,
  .empty-card-slot,
  .add-card-trigger {
    transition: none !important;
    animation: none !important;
  }
  .dragging { transform: none; }
}

/* ---------- Empty column CTA ---------- */
.empty-card-slot {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  margin: 0.1rem 0.1rem 0.5rem;
  padding: 1rem 0.8rem;
  background: transparent;
  border: 1.5px dashed var(--column-edge);
  border-radius: 10px;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.85rem;
  cursor: pointer;
  transition: border-color 160ms ease, color 160ms ease, background 160ms ease;
}
.empty-card-slot:hover {
  border-color: var(--ink-muted);
  color: var(--ink);
  background: color-mix(in oklab, var(--paper) 50%, transparent);
}
.empty-card-slot:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.empty-card-plus {
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-size: 1rem;
  line-height: 1;
}

.empty-filter-note {
  margin: 0.1rem 0.2rem 0.5rem;
  padding: 0.4rem 0.5rem;
  text-align: center;
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-size: 0.72rem;
  color: var(--ink-muted);
  letter-spacing: 0.05em;
}

.column-foot { margin-top: 0.4rem; }

.add-card-trigger {
  width: 100%;
  background: transparent;
  border: 1.5px dashed var(--rule);
  color: var(--ink-muted);
  padding: 0.55rem 0.6rem;
  border-radius: 10px;
  font-family: inherit;
  font-size: 0.88rem;
  cursor: pointer;
  transition: border-color 160ms ease, color 160ms ease, background 160ms ease;
}
.add-card-trigger:hover {
  border-color: var(--ink-muted);
  color: var(--ink);
  background: color-mix(in oklab, var(--paper) 60%, transparent);
}

.add-card {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.add-card-input {
  font-family: inherit;
  font-size: 0.92rem;
  color: var(--ink);
  background: var(--paper);
  border: 1.5px solid var(--accent);
  border-radius: 10px;
  padding: 0.55rem 0.65rem;
  outline: none;
  resize: vertical;
  box-shadow: 0 0 0 3px color-mix(in oklab, var(--accent) 18%, transparent);
}
.add-card-actions { display: flex; gap: 0.4rem; }
.btn-sm { padding: 0.35rem 0.7rem; font-size: 0.85rem; border-radius: 8px; }
</style>
