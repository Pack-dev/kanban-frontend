import { defineStore } from 'pinia'
import { ref } from 'vue'
import client from '../api/client'
import { useToast } from '../composables/useToast'

// Boards store — mirrors the optimistic-with-snapshot-rollback pattern
// previously used by the todos store. On any mutation failure we restore
// the snapshot and surface a toast.
export const useBoardsStore = defineStore('boards', () => {
  const boards = ref([])
  const currentBoard = ref(null)
  const loading = ref(false)
  const toast = useToast()

  function snapshotBoards() {
    // Deep-clone enough for rollback. Boards are flat objects; this is cheap.
    return boards.value.map((b) => ({ ...b }))
  }

  function snapshotCurrent() {
    if (!currentBoard.value) return null
    return JSON.parse(JSON.stringify(currentBoard.value))
  }

  function errorMessage(err, fallback) {
    return err?.response?.data?.error || fallback
  }

  async function fetchAll() {
    loading.value = true
    try {
      const { data } = await client.get('/boards')
      boards.value = data?.boards ?? []
    } catch (err) {
      toast.error(errorMessage(err, 'could not load boards'))
      throw err
    } finally {
      loading.value = false
    }
  }

  async function create(name) {
    // Server-roundtrip first (server assigns id + position).
    try {
      const { data } = await client.post('/boards', { name })
      boards.value.push(data)
      // Keep sidebar order stable by position.
      boards.value.sort((a, b) => a.position - b.position)
      return data
    } catch (err) {
      toast.error(errorMessage(err, 'could not create board'))
      throw err
    }
  }

  async function rename(id, name) {
    const snap = snapshotBoards()
    const curSnap = snapshotCurrent()
    const target = boards.value.find((b) => b.id === id)
    if (target) target.name = name
    if (currentBoard.value && currentBoard.value.id === id) {
      currentBoard.value.name = name
    }
    try {
      const { data } = await client.put(`/boards/${id}`, { name })
      // Reconcile from server (updated_at, etc.).
      const idx = boards.value.findIndex((b) => b.id === id)
      if (idx !== -1) boards.value[idx] = { ...boards.value[idx], ...data }
      if (currentBoard.value && currentBoard.value.id === id) {
        currentBoard.value.name = data.name
        currentBoard.value.updated_at = data.updated_at
      }
      return data
    } catch (err) {
      boards.value = snap
      if (curSnap) currentBoard.value = curSnap
      toast.error(errorMessage(err, 'could not rename board'))
      throw err
    }
  }

  async function reorder(id, position) {
    const snap = snapshotBoards()
    const target = boards.value.find((b) => b.id === id)
    if (target) {
      target.position = position
      boards.value.sort((a, b) => a.position - b.position)
    }
    try {
      const { data } = await client.put(`/boards/${id}`, { position })
      return data
    } catch (err) {
      boards.value = snap
      toast.error(errorMessage(err, 'could not reorder board'))
      throw err
    }
  }

  async function remove(id) {
    const snap = snapshotBoards()
    boards.value = boards.value.filter((b) => b.id !== id)
    try {
      await client.delete(`/boards/${id}`)
      if (currentBoard.value && currentBoard.value.id === id) {
        currentBoard.value = null
      }
    } catch (err) {
      boards.value = snap
      toast.error(errorMessage(err, 'could not delete board'))
      throw err
    }
  }

  async function open(id) {
    loading.value = true
    try {
      const { data } = await client.get(`/boards/${id}`)
      // Ensure columns and cards are always arrays.
      data.columns = (data.columns ?? []).map((c) => ({
        ...c,
        cards: (c.cards ?? []).map((card) => ({
          labels: [],
          checklist: [],
          ...card,
        })),
      }))
      data.labels = data.labels ?? []
      currentBoard.value = data
      return data
    } catch (err) {
      toast.error(errorMessage(err, 'could not open board'))
      throw err
    } finally {
      loading.value = false
    }
  }

  // Column CRUD lives in the boards store because it mutates currentBoard.
  async function addColumn(name) {
    if (!currentBoard.value) return
    // position auto-appended (max + 1, or 1).
    const cols = currentBoard.value.columns
    const nextPos = cols.length === 0 ? 1 : Math.max(...cols.map((c) => c.position)) + 1
    try {
      const { data } = await client.post(`/boards/${currentBoard.value.id}/columns`, {
        name,
        position: nextPos,
      })
      currentBoard.value.columns.push({ ...data, cards: [] })
      currentBoard.value.columns.sort((a, b) => a.position - b.position)
      return data
    } catch (err) {
      toast.error(errorMessage(err, 'could not create column'))
      throw err
    }
  }

  async function renameColumn(id, name) {
    if (!currentBoard.value) return
    const snap = snapshotCurrent()
    const col = currentBoard.value.columns.find((c) => c.id === id)
    if (col) col.name = name
    try {
      const { data } = await client.put(`/columns/${id}`, { name })
      const idx = currentBoard.value.columns.findIndex((c) => c.id === id)
      if (idx !== -1) {
        currentBoard.value.columns[idx] = {
          ...currentBoard.value.columns[idx],
          ...data,
        }
      }
      return data
    } catch (err) {
      currentBoard.value = snap
      toast.error(errorMessage(err, 'could not rename column'))
      throw err
    }
  }

  async function removeColumn(id) {
    if (!currentBoard.value) return
    const snap = snapshotCurrent()
    currentBoard.value.columns = currentBoard.value.columns.filter((c) => c.id !== id)
    try {
      await client.delete(`/columns/${id}`)
    } catch (err) {
      currentBoard.value = snap
      toast.error(errorMessage(err, 'could not delete column'))
      throw err
    }
  }

  async function reorderColumn(id, position) {
    if (!currentBoard.value) return
    const snap = snapshotCurrent()
    const col = currentBoard.value.columns.find((c) => c.id === id)
    if (col) {
      col.position = position
      currentBoard.value.columns.sort((a, b) => a.position - b.position)
    }
    try {
      const { data } = await client.put(`/columns/${id}`, { position })
      return data
    } catch (err) {
      currentBoard.value = snap
      toast.error(errorMessage(err, 'could not reorder column'))
      throw err
    }
  }

  return {
    boards,
    currentBoard,
    loading,
    fetchAll,
    create,
    rename,
    reorder,
    remove,
    open,
    addColumn,
    renameColumn,
    removeColumn,
    reorderColumn,
  }
})
