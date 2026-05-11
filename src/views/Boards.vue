<script setup>
import { onMounted, ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useBoardsStore } from '../stores/boards'

const router = useRouter()
const boardsStore = useBoardsStore()

const showCreate = ref(false)
const newName = ref('')
const creating = ref(false)
const renameId = ref(null)
const renameValue = ref('')

const sorted = computed(() =>
  [...boardsStore.boards].sort((a, b) => a.position - b.position),
)

onMounted(async () => {
  try {
    await boardsStore.fetchAll()
  } catch (_) {
    // toast handled in store
  }
})

function openCreate() {
  newName.value = ''
  showCreate.value = true
}

async function submitCreate() {
  const name = newName.value.trim()
  if (!name) return
  creating.value = true
  try {
    const board = await boardsStore.create(name)
    showCreate.value = false
    newName.value = ''
    if (board?.id) router.push({ name: 'board', params: { id: board.id } })
  } catch (_) {
    // toast handled in store
  } finally {
    creating.value = false
  }
}

function cancelCreate() {
  showCreate.value = false
  newName.value = ''
}

function openBoard(id) {
  router.push({ name: 'board', params: { id } })
}

function startRename(board) {
  renameId.value = board.id
  renameValue.value = board.name
}

async function commitRename() {
  if (renameId.value == null) return
  const id = renameId.value
  const name = renameValue.value.trim()
  renameId.value = null
  renameValue.value = ''
  if (!name) return
  try {
    await boardsStore.rename(id, name)
  } catch (_) {
    // toast handled in store
  }
}

function cancelRename() {
  renameId.value = null
  renameValue.value = ''
}

async function confirmDelete(board) {
  if (!confirm(`Delete board "${board.name}"? This cannot be undone.`)) return
  try {
    await boardsStore.remove(board.id)
  } catch (_) {
    // toast handled in store
  }
}
</script>

<template>
  <section class="boards-page">
    <header class="boards-head">
      <div>
        <p class="lede">your boards</p>
        <h1>stack</h1>
      </div>
      <button class="btn btn-primary" type="button" @click="openCreate" v-if="!showCreate">
        + new board
      </button>
    </header>

    <transition name="fade">
      <form v-if="showCreate" class="create-card form" @submit.prevent="submitCreate">
        <label>
          <span>board name</span>
          <input
            v-model="newName"
            type="text"
            required
            maxlength="120"
            placeholder="e.g. summer launch"
            autofocus
          />
        </label>
        <div class="create-actions">
          <button class="btn btn-ghost" type="button" @click="cancelCreate">cancel</button>
          <button class="btn btn-primary" type="submit" :disabled="creating">
            {{ creating ? 'creating…' : 'create board' }}
          </button>
        </div>
      </form>
    </transition>

    <div v-if="boardsStore.loading && sorted.length === 0" class="empty">
      <p>loading…</p>
    </div>

    <div v-else-if="sorted.length === 0 && !showCreate" class="empty">
      <h2>no boards yet.</h2>
      <p class="muted">create your first board to start stacking.</p>
      <button class="btn btn-primary" type="button" @click="openCreate">
        + create your first board
      </button>
    </div>

    <transition-group name="card" tag="ul" class="board-list" v-else>
      <li
        v-for="board in sorted"
        :key="board.id"
        class="board-card auth-card"
        @click="openBoard(board.id)"
      >
        <div class="board-card-row">
          <div class="board-card-meta">
            <p class="lede">board</p>
            <h2 v-if="renameId !== board.id" @dblclick.stop="startRename(board)">
              {{ board.name }}
            </h2>
            <input
              v-else
              v-model="renameValue"
              class="rename-input"
              type="text"
              @click.stop
              @keydown.enter.prevent="commitRename"
              @keydown.esc.prevent="cancelRename"
              @blur="commitRename"
              autofocus
            />
          </div>
          <div class="board-card-actions" @click.stop>
            <button
              class="icon-btn"
              type="button"
              :aria-label="`rename ${board.name}`"
              @click="startRename(board)"
            >
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <path d="M11 2.5l2.5 2.5L5.5 13H3v-2.5L11 2.5z" />
              </svg>
            </button>
            <button
              class="icon-btn icon-btn-danger"
              type="button"
              :aria-label="`delete ${board.name}`"
              @click="confirmDelete(board)"
            >
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <path d="M3 4h10M6 4V2.5h4V4M5 4l.5 9h5L11 4M7 7v3M9 7v3" />
              </svg>
            </button>
          </div>
        </div>
      </li>
    </transition-group>
  </section>
</template>

<style scoped>
.boards-page {
  max-width: 760px;
  margin: 0 auto;
  padding: 2.5rem clamp(1rem, 3vw, 2rem) 4rem;
}
.boards-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.6rem;
}

.create-card {
  background: var(--paper);
  border: 1px solid var(--rule);
  border-radius: 14px;
  padding: 1.4rem 1.4rem;
  box-shadow: var(--shadow-card);
  margin-bottom: 1.5rem;
  position: relative;
  overflow: hidden;
}
.create-card::before {
  content: '';
  position: absolute;
  inset: 0 0 auto 0;
  height: 4px;
  background: linear-gradient(90deg, var(--label-2), var(--label-5), var(--label-7));
}
.create-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 0.4rem;
}

.empty {
  text-align: center;
  padding: 3rem 1rem;
  color: var(--ink-muted);
}
.empty h2 { margin-bottom: 0.5rem; }
.empty .muted { margin-bottom: 1.4rem; }

.board-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.board-card {
  margin: 0;
  padding: 1.1rem 1.3rem;
  cursor: pointer;
  transition: transform 160ms ease, box-shadow 200ms ease;
}
.board-card:hover {
  transform: translateY(-1px);
  box-shadow: var(--shadow-card-hover);
}
.board-card::before {
  height: 4px;
  background: linear-gradient(90deg, var(--label-1), var(--label-4) 40%, var(--label-6) 75%, var(--label-7));
}

.board-card-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}
.board-card-meta { min-width: 0; flex: 1; }
.board-card-meta h2 {
  font-size: 1.3rem;
  margin-top: 0.15rem;
  word-break: break-word;
}
.rename-input {
  font-family: inherit;
  font-size: 1.3rem;
  font-weight: 700;
  color: var(--ink);
  background: var(--paper-2);
  border: 1.5px solid var(--accent);
  padding: 0.35rem 0.6rem;
  border-radius: 8px;
  width: 100%;
  outline: none;
  box-shadow: 0 0 0 3px color-mix(in oklab, var(--accent) 18%, transparent);
}

.board-card-actions {
  display: flex;
  gap: 0.35rem;
  flex: none;
}

.icon-btn {
  width: 34px;
  height: 34px;
  border-radius: 8px;
  border: 1.5px solid var(--rule);
  background: var(--paper-2);
  color: var(--ink-soft);
  cursor: pointer;
  display: grid;
  place-items: center;
  transition: background 160ms ease, color 160ms ease, border-color 160ms ease, transform 120ms ease;
}
.icon-btn svg { width: 14px; height: 14px; }
.icon-btn:hover { color: var(--ink); border-color: var(--ink-muted); transform: translateY(-1px); }
.icon-btn-danger:hover { color: var(--accent-deep); border-color: var(--accent); }
[data-theme='dark'] .icon-btn-danger:hover { color: var(--accent); }

.fade-enter-active,
.fade-leave-active {
  transition: opacity 220ms ease, transform 220ms ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

.card-enter-active,
.card-leave-active {
  transition: opacity 240ms ease, transform 240ms ease;
}
.card-enter-from {
  opacity: 0;
  transform: translateY(6px) scale(0.98);
}
.card-leave-to {
  opacity: 0;
  transform: scale(0.95);
}
.card-move {
  transition: transform 220ms ease;
}
</style>
