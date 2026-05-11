<script setup>
import { ref, onMounted, computed } from 'vue'
import client from '../api/client'
import { useAuthStore } from '../stores/auth'
import { useToast } from '../composables/useToast'

const auth = useAuthStore()
const toast = useToast()

const users = ref([])
const boards = ref([])
const loading = ref(false)
const error = ref('')

const meId = computed(() => auth.user?.id)

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [u, b] = await Promise.all([
      client.get('/admin/users'),
      client.get('/admin/boards'),
    ])
    users.value = u.data.users || []
    boards.value = b.data.boards || []
  } catch (e) {
    error.value = e?.response?.data?.error || 'could not load admin data'
  } finally {
    loading.value = false
  }
}

onMounted(load)

async function changeRole(user, nextRole) {
  if (user.role === nextRole) return
  if (user.id === meId.value && nextRole !== 'admin') {
    toast.error("you can't demote yourself")
    return
  }
  try {
    await client.put(`/admin/users/${user.id}/role`, { role: nextRole })
    user.role = nextRole
    toast.success(`${user.email} is now ${nextRole}`)
  } catch (e) {
    toast.error(e?.response?.data?.error || 'could not change role')
  }
}

async function deleteUser(user) {
  if (user.id === meId.value) {
    toast.error("you can't delete yourself")
    return
  }
  const ok = confirm(
    `Delete user "${user.email}" and ALL their boards/cards? This cannot be undone.`,
  )
  if (!ok) return
  try {
    await client.delete(`/admin/users/${user.id}`)
    users.value = users.value.filter((u) => u.id !== user.id)
    boards.value = boards.value.filter((b) => b.user_id !== user.id)
    toast.success(`${user.email} deleted`)
  } catch (e) {
    toast.error(e?.response?.data?.error || 'could not delete user')
  }
}

function fmtDate(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(d)
}
</script>

<template>
  <section class="admin-page">
    <header class="admin-head">
      <div>
        <p class="lede">admin</p>
        <h1>control panel</h1>
      </div>
      <button class="btn btn-ghost" type="button" @click="load" :disabled="loading">
        {{ loading ? 'refreshing…' : 'refresh' }}
      </button>
    </header>

    <p v-if="error" class="error-banner">{{ error }}</p>

    <!-- Users -->
    <section class="block">
      <header class="block-head">
        <h2>users</h2>
        <span class="count">{{ users.length }}</span>
      </header>

      <div class="card-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th>email</th>
              <th>role</th>
              <th>boards</th>
              <th>joined</th>
              <th class="actions-col">actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="u in users" :key="u.id" :class="{ 'is-me': u.id === meId }">
              <td>
                <span class="email">{{ u.email }}</span>
                <span v-if="u.id === meId" class="me-tag">you</span>
              </td>
              <td>
                <span
                  class="role-pill"
                  :class="`role-pill--${u.role}`"
                >
                  {{ u.role }}
                </span>
              </td>
              <td class="num">{{ u.board_count }}</td>
              <td class="muted">{{ fmtDate(u.created_at) }}</td>
              <td class="actions-col">
                <button
                  v-if="u.role !== 'admin'"
                  class="row-btn"
                  type="button"
                  @click="changeRole(u, 'admin')"
                  :disabled="u.id === meId"
                >
                  promote
                </button>
                <button
                  v-if="u.role === 'admin'"
                  class="row-btn"
                  type="button"
                  @click="changeRole(u, 'user')"
                  :disabled="u.id === meId"
                >
                  demote
                </button>
                <button
                  class="row-btn danger"
                  type="button"
                  @click="deleteUser(u)"
                  :disabled="u.id === meId"
                >
                  delete
                </button>
              </td>
            </tr>
            <tr v-if="users.length === 0 && !loading">
              <td colspan="5" class="empty-cell">no users yet.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- Boards -->
    <section class="block">
      <header class="block-head">
        <h2>all boards</h2>
        <span class="count">{{ boards.length }}</span>
      </header>
      <div class="card-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th>name</th>
              <th>owner</th>
              <th>created</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="b in boards" :key="b.id">
              <td>{{ b.name }}</td>
              <td class="muted">{{ b.user_email }}</td>
              <td class="muted">{{ fmtDate(b.created_at) }}</td>
            </tr>
            <tr v-if="boards.length === 0 && !loading">
              <td colspan="3" class="empty-cell">no boards yet.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </section>
</template>

<style scoped>
.admin-page {
  max-width: 920px;
  margin: 0 auto;
  padding: 2.2rem clamp(1rem, 3vw, 2rem) 4rem;
  display: flex;
  flex-direction: column;
  gap: 2rem;
}
.admin-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
}

.error-banner {
  background: var(--accent-soft);
  color: var(--accent-deep);
  border: 1px solid color-mix(in oklab, var(--accent) 30%, transparent);
  padding: 0.6rem 0.9rem;
  border-radius: 10px;
  margin: 0;
}
[data-theme='dark'] .error-banner { color: var(--accent); }

.block {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}
.block-head {
  display: flex;
  align-items: baseline;
  gap: 0.7rem;
}
.block-head h2 {
  font-size: 1.1rem;
  margin: 0;
}
.count {
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.72rem;
  color: var(--ink-muted);
  background: var(--paper-2);
  padding: 0.1rem 0.5rem;
  border-radius: 999px;
  border: 1px solid var(--rule);
}

.card-wrap {
  background: var(--paper);
  border: 1px solid var(--rule);
  border-radius: 14px;
  overflow: hidden;
  box-shadow: var(--shadow-card);
  position: relative;
}
.card-wrap::before {
  content: '';
  position: absolute;
  inset: 0 0 auto 0;
  height: 4px;
  background: linear-gradient(90deg, var(--label-1), var(--label-4) 50%, var(--label-7));
}

.admin-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9rem;
}
.admin-table thead th {
  text-align: left;
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.7rem;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--ink-muted);
  padding: 0.85rem 0.9rem 0.55rem;
  border-bottom: 1px dashed var(--rule);
}
.admin-table tbody td {
  padding: 0.7rem 0.9rem;
  border-bottom: 1px solid var(--rule);
  vertical-align: middle;
}
.admin-table tbody tr:last-child td { border-bottom: none; }
.admin-table tbody tr.is-me { background: color-mix(in oklab, var(--accent) 4%, transparent); }
.admin-table .muted { color: var(--ink-muted); }
.admin-table .num {
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.85rem;
}
.admin-table .empty-cell {
  text-align: center;
  color: var(--ink-muted);
  padding: 1.5rem 1rem;
  font-style: italic;
}

.email { font-weight: 500; }
.me-tag {
  margin-left: 0.5rem;
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.6rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--accent-deep);
  background: var(--accent-soft);
  padding: 0.05rem 0.4rem;
  border-radius: 999px;
}
[data-theme='dark'] .me-tag { color: var(--accent); }

.role-pill {
  display: inline-block;
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.7rem;
  letter-spacing: 0.06em;
  padding: 0.18rem 0.55rem;
  border-radius: 999px;
  border: 1px solid var(--rule);
  background: var(--paper-2);
  color: var(--ink-muted);
}
.role-pill--admin {
  color: var(--accent-deep);
  background: var(--accent-soft);
  border-color: color-mix(in oklab, var(--accent) 35%, transparent);
  font-weight: 600;
}
[data-theme='dark'] .role-pill--admin { color: var(--accent); }

.actions-col {
  display: flex;
  gap: 0.35rem;
  flex-wrap: wrap;
  justify-content: flex-end;
}
.row-btn {
  font: inherit;
  font-size: 0.78rem;
  padding: 0.32rem 0.7rem;
  border-radius: 8px;
  border: 1.5px solid var(--rule);
  background: var(--paper-2);
  color: var(--ink-soft);
  cursor: pointer;
  transition: border-color 140ms ease, color 140ms ease, background 140ms ease;
}
.row-btn:hover:not(:disabled) {
  border-color: var(--ink-muted);
  color: var(--ink);
}
.row-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.row-btn.danger {
  color: var(--accent-deep);
  border-color: color-mix(in oklab, var(--accent) 30%, transparent);
}
[data-theme='dark'] .row-btn.danger { color: var(--accent); }
.row-btn.danger:hover:not(:disabled) {
  background: var(--accent-soft);
  border-color: var(--accent);
}

@media (max-width: 600px) {
  .admin-table { font-size: 0.8rem; }
  .admin-table thead th,
  .admin-table tbody td { padding: 0.55rem 0.6rem; }
}
</style>
