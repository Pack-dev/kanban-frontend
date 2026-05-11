<script setup>
import { onMounted, ref, watch, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import draggable from 'vuedraggable'
import BoardColumn from '../components/BoardColumn.vue'
import CardModal from '../components/CardModal.vue'
import { useBoardsStore } from '../stores/boards'

const route = useRoute()
const router = useRouter()
const boardsStore = useBoardsStore()

const loadError = ref('')
const renamingBoard = ref(false)
const boardNameDraft = ref('')
const addingColumn = ref(false)
const newColumnName = ref('')
const openCardId = ref(null)
const filterQuery = ref('')

const isFiltering = computed(() => filterQuery.value.trim().length > 0)

function openCard(id) {
  openCardId.value = id
}

function closeCard() {
  openCardId.value = null
}

const board = computed(() => boardsStore.currentBoard)

async function load(id) {
  loadError.value = ''
  try {
    await boardsStore.open(id)
  } catch (e) {
    if (e?.response?.status === 404) {
      loadError.value = 'board not found'
    } else {
      loadError.value = e?.response?.data?.error || 'could not load board'
    }
  }
}

onMounted(() => {
  load(route.params.id)
})

watch(
  () => route.params.id,
  (id) => {
    if (id) load(id)
  },
)

function startBoardRename() {
  if (!board.value) return
  boardNameDraft.value = board.value.name
  renamingBoard.value = true
}

async function commitBoardRename() {
  if (!renamingBoard.value || !board.value) return
  const name = boardNameDraft.value.trim()
  renamingBoard.value = false
  if (!name || name === board.value.name) return
  try {
    await boardsStore.rename(board.value.id, name)
  } catch (_) {}
}

function cancelBoardRename() {
  renamingBoard.value = false
}

function startAddColumn() {
  newColumnName.value = ''
  addingColumn.value = true
}

async function submitAddColumn() {
  const name = newColumnName.value.trim()
  if (!name) {
    addingColumn.value = false
    return
  }
  try {
    await boardsStore.addColumn(name)
    newColumnName.value = ''
    addingColumn.value = false
  } catch (_) {}
}

function cancelAddColumn() {
  addingColumn.value = false
  newColumnName.value = ''
}

function goBack() {
  router.push({ name: 'boards' })
}

// Column drag (T3.8). On drop, persist via PUT /api/columns/:id.
async function onColumnChange(evt) {
  if (!board.value) return
  if (evt.moved) {
    const moved = evt.moved.element
    const newIndex = evt.moved.newIndex
    const others = board.value.columns.filter((c) => c.id !== moved.id)
    let newPos
    if (others.length === 0) newPos = 1
    else if (newIndex <= 0) newPos = others[0].position - 1
    else if (newIndex >= others.length) newPos = others[others.length - 1].position + 1
    else newPos = (others[newIndex - 1].position + others[newIndex].position) / 2
    try {
      await boardsStore.reorderColumn(moved.id, newPos)
    } catch (_) {
      try { await boardsStore.open(board.value.id) } catch (_) {}
    }
  }
}
</script>

<template>
  <section class="board-page">
    <div v-if="loadError" class="board-error">
      <p class="lede">oops</p>
      <h1>{{ loadError }}</h1>
      <button class="btn btn-ghost" type="button" @click="goBack">back to boards</button>
    </div>

    <template v-else-if="board">
      <header class="board-bar">
        <div class="board-bar-left">
          <button class="back-btn" type="button" @click="goBack" aria-label="back to boards">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M10 3L5 8l5 5" />
            </svg>
          </button>
          <div class="board-name-wrap">
            <p class="lede">board</p>
            <h1 v-if="!renamingBoard" class="board-name" @dblclick="startBoardRename">
              {{ board.name }}
            </h1>
            <input
              v-else
              v-model="boardNameDraft"
              class="board-name-input"
              type="text"
              @keydown.enter.prevent="commitBoardRename"
              @keydown.esc.prevent="cancelBoardRename"
              @blur="commitBoardRename"
              autofocus
            />
          </div>
        </div>
        <div class="board-bar-right">
          <div class="board-filter">
            <label class="board-filter-label" for="board-filter-input">
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="7" cy="7" r="4.2" />
                <path d="M10.2 10.2L13 13" />
              </svg>
              <span class="visually-hidden">filter cards</span>
            </label>
            <input
              id="board-filter-input"
              v-model="filterQuery"
              type="text"
              class="board-filter-input"
              placeholder="filter cards…"
              autocomplete="off"
            />
            <button
              v-if="isFiltering"
              type="button"
              class="board-filter-clear"
              aria-label="clear filter"
              @click="filterQuery = ''"
            >
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          </div>
          <button v-if="!addingColumn" class="btn btn-primary" type="button" @click="startAddColumn">
            + column
          </button>
        </div>
      </header>

      <p v-if="isFiltering" class="filter-hint" role="status">
        filtering — drag is disabled while a filter is active.
      </p>

      <div class="board-scroll scroll-x">
        <draggable
          v-if="board.columns.length > 0"
          :list="board.columns"
          :group="{ name: 'columns' }"
          item-key="id"
          class="columns-row"
          handle=".column"
          :animation="180"
          :filter="'input,textarea,button,.menu-btn,.column-menu,.card-list,.add-card,.rename-input'"
          :prevent-on-filter="false"
          :disabled="isFiltering"
          ghost-class="drag-ghost"
          drag-class="dragging"
          @change="onColumnChange"
        >
          <template #item="{ element }">
            <BoardColumn
              :column="element"
              :query="filterQuery"
              @open-card="openCard"
            />
          </template>
        </draggable>

        <div v-else-if="!addingColumn" class="empty-columns">
          <div class="empty-columns-card">
            <p class="lede">empty board</p>
            <h2>no columns yet.</h2>
            <p class="muted">add your first column to get started.</p>
            <button class="btn btn-primary" type="button" @click="startAddColumn">
              + add your first column
            </button>
          </div>
        </div>

        <form v-if="addingColumn" class="add-column" @submit.prevent="submitAddColumn">
          <input
            v-model="newColumnName"
            type="text"
            placeholder="column name…"
            class="add-column-input"
            maxlength="120"
            @keydown.esc.prevent="cancelAddColumn"
            autofocus
          />
          <div class="add-column-actions">
            <button class="btn btn-primary btn-sm" type="submit">add</button>
            <button class="btn btn-ghost btn-sm" type="button" @click="cancelAddColumn">cancel</button>
          </div>
        </form>
      </div>
    </template>

    <div v-else class="board-loading">
      <p class="lede">loading…</p>
    </div>

    <CardModal
      v-if="openCardId !== null"
      :card-id="openCardId"
      @close="closeCard"
    />
  </section>
</template>

<style scoped>
.board-page {
  display: flex;
  flex-direction: column;
  min-height: calc(100vh - 110px);
}

.board-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem clamp(1rem, 3vw, 2rem) 0.6rem;
  flex-wrap: wrap;
}
.board-bar-left {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-width: 0;
}
.board-bar-right {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  flex-wrap: wrap;
}

/* ---------- Filter ---------- */
.board-filter {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  background: var(--paper-2);
  border: 1.5px solid var(--rule);
  border-radius: 10px;
  padding: 0.1rem 0.4rem 0.1rem 0.55rem;
  transition: border-color 160ms ease, background 160ms ease, box-shadow 160ms ease;
}
.board-filter:focus-within {
  border-color: var(--accent);
  background: var(--paper);
  box-shadow: 0 0 0 3px color-mix(in oklab, var(--accent) 18%, transparent);
}
.board-filter-label {
  display: grid;
  place-items: center;
  color: var(--ink-muted);
  margin: 0;
}
.board-filter-label svg { width: 14px; height: 14px; }
.board-filter-input {
  font: inherit;
  font-size: 0.9rem;
  color: var(--ink);
  background: transparent;
  border: none;
  padding: 0.45rem 0.2rem;
  outline: none;
  min-width: 0;
  width: 12rem;
}
.board-filter-input::placeholder { color: var(--ink-faint); }
.board-filter-clear {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border: none;
  background: transparent;
  color: var(--ink-faint);
  border-radius: 6px;
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease;
}
.board-filter-clear:hover { background: var(--accent-soft); color: var(--accent-deep); }
[data-theme='dark'] .board-filter-clear:hover { color: var(--accent); }
.board-filter-clear svg { width: 11px; height: 11px; }

.filter-hint {
  margin: 0 clamp(1rem, 3vw, 2rem) 0;
  padding: 0.35rem 0.7rem;
  display: inline-block;
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-size: 0.72rem;
  letter-spacing: 0.05em;
  color: var(--warn);
  background: color-mix(in oklab, var(--warn) 14%, var(--paper));
  border: 1px solid color-mix(in oklab, var(--warn) 30%, transparent);
  border-radius: 999px;
  align-self: flex-start;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
.back-btn {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border: 1.5px solid var(--rule);
  background: var(--paper);
  color: var(--ink-soft);
  border-radius: 8px;
  cursor: pointer;
  transition: border-color 160ms ease, color 160ms ease, transform 120ms ease;
}
.back-btn svg { width: 16px; height: 16px; }
.back-btn:hover { color: var(--ink); border-color: var(--ink-muted); transform: translateY(-1px); }

.board-name-wrap { min-width: 0; }
.board-name {
  font-size: clamp(1.4rem, 2.4vw, 2rem);
  margin-top: 0.1rem;
  word-break: break-word;
}
.board-name-input {
  font-family: inherit;
  font-size: clamp(1.4rem, 2.4vw, 2rem);
  font-weight: 700;
  letter-spacing: -0.025em;
  color: var(--ink);
  background: var(--paper);
  border: 1.5px solid var(--accent);
  padding: 0.25rem 0.5rem;
  border-radius: 10px;
  outline: none;
  min-width: 240px;
  box-shadow: 0 0 0 3px color-mix(in oklab, var(--accent) 18%, transparent);
}

.board-scroll {
  flex: 1;
  overflow-x: auto;
  padding: 1rem clamp(1rem, 3vw, 2rem) 2rem;
}
.columns-row {
  display: inline-flex;
  flex-direction: row;
  gap: 0.9rem;
  align-items: flex-start;
  min-height: 100px;
}

.add-column {
  display: inline-flex;
  flex-direction: column;
  gap: 0.4rem;
  margin-left: 0.9rem;
  vertical-align: top;
  background: var(--column);
  border: 1px dashed var(--column-edge);
  border-radius: 14px;
  padding: 0.6rem;
  width: 260px;
}
.add-column-input {
  font: inherit;
  font-size: 0.95rem;
  color: var(--ink);
  background: var(--paper);
  border: 1.5px solid var(--accent);
  border-radius: 8px;
  padding: 0.45rem 0.6rem;
  outline: none;
  box-shadow: 0 0 0 3px color-mix(in oklab, var(--accent) 18%, transparent);
}
.add-column-actions { display: flex; gap: 0.4rem; }
.btn-sm { padding: 0.35rem 0.7rem; font-size: 0.85rem; border-radius: 8px; }

/* ---------- Empty board (no columns) ---------- */
.empty-columns {
  display: grid;
  place-items: center;
  width: 100%;
  min-height: 260px;
  padding: 2rem 1rem;
}
.empty-columns-card {
  background: var(--paper);
  border: 1px solid var(--rule);
  border-radius: 14px;
  box-shadow: var(--shadow-card);
  padding: 2rem 2.2rem 2.1rem;
  max-width: 420px;
  text-align: center;
  position: relative;
  overflow: hidden;
}
.empty-columns-card::before {
  content: '';
  position: absolute;
  inset: 0 0 auto 0;
  height: 4px;
  background: linear-gradient(90deg, var(--label-3), var(--label-5), var(--label-7));
}
.empty-columns-card .lede { margin-top: 0; }
.empty-columns-card h2 { margin: 0.2rem 0 0.55rem; }
.empty-columns-card .muted { color: var(--ink-muted); margin-bottom: 1.1rem; }

/* ---------- Drag ghost (columns + cards via deep) ---------- */
.drag-ghost {
  opacity: 0.5;
  box-shadow: var(--shadow-card-hover);
  background: var(--paper-2);
}
.dragging {
  transform: rotate(1.2deg);
}

/* ---------- Column add/remove/move (transition-group name="column") ---------- */
.column-enter-active,
.column-leave-active {
  transition: opacity 220ms ease, transform 220ms ease;
}
.column-enter-from {
  opacity: 0;
  transform: translateY(-6px) scale(0.98);
}
.column-leave-to {
  opacity: 0;
  transform: scale(0.96);
}
.column-move {
  transition: transform 240ms ease;
}

@media (prefers-reduced-motion: reduce) {
  .column-enter-active,
  .column-leave-active,
  .column-move,
  .back-btn,
  .empty-columns-card {
    transition: none !important;
    animation: none !important;
  }
  .dragging { transform: none; }
}

.board-error {
  max-width: 480px;
  margin: 4rem auto;
  text-align: center;
  padding: 2rem;
  background: var(--paper);
  border: 1px solid var(--rule);
  border-radius: 14px;
  box-shadow: var(--shadow-card);
}
.board-error h1 { margin-bottom: 1.4rem; }

.board-loading {
  text-align: center;
  padding: 4rem 1rem;
  color: var(--ink-muted);
}
</style>
