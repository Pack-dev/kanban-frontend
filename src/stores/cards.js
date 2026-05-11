import { defineStore } from 'pinia'
import client from '../api/client'
import { useBoardsStore } from './boards'
import { useToast } from '../composables/useToast'

// Cards store — operates on the columns + cards in `boards.currentBoard`.
// Optimistic with snapshot rollback. Toast on every error.
export const useCardsStore = defineStore('cards', () => {
  const toast = useToast()

  function getBoardState() {
    return useBoardsStore()
  }

  function snapshotCurrent(boards) {
    if (!boards.currentBoard) return null
    return JSON.parse(JSON.stringify(boards.currentBoard))
  }

  function errorMessage(err, fallback) {
    return err?.response?.data?.error || fallback
  }

  function findCard(boards, cardId) {
    if (!boards.currentBoard) return null
    for (const col of boards.currentBoard.columns) {
      const idx = col.cards.findIndex((c) => c.id === cardId)
      if (idx !== -1) return { column: col, index: idx, card: col.cards[idx] }
    }
    return null
  }

  async function create(columnId, title, position) {
    const boards = getBoardState()
    if (!boards.currentBoard) return
    const col = boards.currentBoard.columns.find((c) => c.id === columnId)
    if (!col) return
    try {
      const { data } = await client.post(`/columns/${columnId}/cards`, {
        title,
        position,
      })
      col.cards.push({ labels: [], checklist: [], ...data })
      col.cards.sort((a, b) => a.position - b.position)
      return data
    } catch (err) {
      toast.error(errorMessage(err, 'could not create card'))
      throw err
    }
  }

  async function update(id, patch) {
    const boards = getBoardState()
    const snap = snapshotCurrent(boards)
    const located = findCard(boards, id)
    if (located) {
      // Apply patch locally.
      Object.assign(located.card, patch)
      // If position changed, keep the column sorted.
      if ('position' in patch) {
        located.column.cards.sort((a, b) => a.position - b.position)
      }
    }
    try {
      const { data } = await client.put(`/cards/${id}`, patch)
      // Reconcile timestamps / canonical fields without losing labels/checklist.
      const after = findCard(boards, id)
      if (after) {
        after.card.title = data.title
        after.card.description = data.description
        after.card.due_date = data.due_date
        after.card.position = data.position
        after.card.column_id = data.column_id
        after.card.updated_at = data.updated_at
        after.column.cards.sort((a, b) => a.position - b.position)
      }
      return data
    } catch (err) {
      boards.currentBoard = snap
      toast.error(errorMessage(err, 'could not update card'))
      throw err
    }
  }

  async function move(cardId, targetColumnId, targetPosition) {
    const boards = getBoardState()
    if (!boards.currentBoard) return
    const snap = snapshotCurrent(boards)
    const src = findCard(boards, cardId)
    if (!src) return
    const targetCol = boards.currentBoard.columns.find((c) => c.id === targetColumnId)
    if (!targetCol) return

    // Optimistic local move.
    const [moved] = src.column.cards.splice(src.index, 1)
    moved.column_id = targetColumnId
    moved.position = targetPosition
    targetCol.cards.push(moved)
    targetCol.cards.sort((a, b) => a.position - b.position)

    try {
      const { data } = await client.put(`/cards/${cardId}`, {
        column_id: targetColumnId,
        position: targetPosition,
      })
      // Reconcile.
      const after = findCard(boards, cardId)
      if (after) {
        after.card.position = data.position
        after.card.column_id = data.column_id
        after.card.updated_at = data.updated_at
        after.column.cards.sort((a, b) => a.position - b.position)
      }
      return data
    } catch (err) {
      boards.currentBoard = snap
      toast.error(errorMessage(err, 'could not move card'))
      throw err
    }
  }

  async function remove(id) {
    const boards = getBoardState()
    const snap = snapshotCurrent(boards)
    const located = findCard(boards, id)
    if (located) {
      located.column.cards.splice(located.index, 1)
    }
    try {
      await client.delete(`/cards/${id}`)
    } catch (err) {
      boards.currentBoard = snap
      toast.error(errorMessage(err, 'could not delete card'))
      throw err
    }
  }

  // ---------------- Labels ----------------

  async function createLabel(name, color) {
    const boards = getBoardState()
    if (!boards.currentBoard) return
    try {
      const { data } = await client.post(
        `/boards/${boards.currentBoard.id}/labels`,
        { name, color },
      )
      boards.currentBoard.labels = boards.currentBoard.labels || []
      boards.currentBoard.labels.push(data)
      return data
    } catch (err) {
      toast.error(errorMessage(err, 'could not create label'))
      throw err
    }
  }

  async function renameLabel(id, patch) {
    const boards = getBoardState()
    if (!boards.currentBoard) return
    const snap = snapshotCurrent(boards)
    const label = (boards.currentBoard.labels || []).find((l) => l.id === id)
    if (label) Object.assign(label, patch)
    // Also update label refs on cards.
    for (const col of boards.currentBoard.columns) {
      for (const card of col.cards) {
        const ref = (card.labels || []).find((l) => l.id === id)
        if (ref) Object.assign(ref, patch)
      }
    }
    try {
      const { data } = await client.put(`/labels/${id}`, patch)
      return data
    } catch (err) {
      boards.currentBoard = snap
      toast.error(errorMessage(err, 'could not update label'))
      throw err
    }
  }

  async function deleteLabel(id) {
    const boards = getBoardState()
    if (!boards.currentBoard) return
    const snap = snapshotCurrent(boards)
    boards.currentBoard.labels = (boards.currentBoard.labels || []).filter(
      (l) => l.id !== id,
    )
    // Cascade: detach from every card locally (backend will cascade via FK).
    for (const col of boards.currentBoard.columns) {
      for (const card of col.cards) {
        if (!card.labels) continue
        card.labels = card.labels.filter((l) => l.id !== id)
      }
    }
    try {
      await client.delete(`/labels/${id}`)
    } catch (err) {
      boards.currentBoard = snap
      toast.error(errorMessage(err, 'could not delete label'))
      throw err
    }
  }

  async function attachLabel(cardId, labelId) {
    const boards = getBoardState()
    if (!boards.currentBoard) return
    const located = findCard(boards, cardId)
    if (!located) return
    const label = (boards.currentBoard.labels || []).find((l) => l.id === labelId)
    if (!label) return
    if (!located.card.labels) located.card.labels = []
    if (located.card.labels.some((l) => l.id === labelId)) return
    const snap = snapshotCurrent(boards)
    located.card.labels.push({ ...label })
    try {
      await client.post(`/cards/${cardId}/labels`, { label_id: labelId })
    } catch (err) {
      boards.currentBoard = snap
      toast.error(errorMessage(err, 'could not attach label'))
      throw err
    }
  }

  async function detachLabel(cardId, labelId) {
    const boards = getBoardState()
    if (!boards.currentBoard) return
    const located = findCard(boards, cardId)
    if (!located) return
    if (!located.card.labels) return
    const snap = snapshotCurrent(boards)
    located.card.labels = located.card.labels.filter((l) => l.id !== labelId)
    try {
      await client.delete(`/cards/${cardId}/labels/${labelId}`)
    } catch (err) {
      boards.currentBoard = snap
      toast.error(errorMessage(err, 'could not detach label'))
      throw err
    }
  }

  // ---------------- Checklist ----------------

  async function createChecklistItem(cardId, text) {
    const boards = getBoardState()
    if (!boards.currentBoard) return
    const located = findCard(boards, cardId)
    if (!located) return
    if (!located.card.checklist) located.card.checklist = []
    const items = located.card.checklist
    const nextPos =
      items.length === 0 ? 1 : Math.max(...items.map((i) => i.position)) + 1
    try {
      const { data } = await client.post(`/cards/${cardId}/checklist`, {
        text,
        position: nextPos,
      })
      located.card.checklist.push(data)
      located.card.checklist.sort((a, b) => a.position - b.position)
      return data
    } catch (err) {
      toast.error(errorMessage(err, 'could not add checklist item'))
      throw err
    }
  }

  function findChecklistItem(boards, itemId) {
    if (!boards.currentBoard) return null
    for (const col of boards.currentBoard.columns) {
      for (const card of col.cards) {
        if (!card.checklist) continue
        const idx = card.checklist.findIndex((i) => i.id === itemId)
        if (idx !== -1) return { card, index: idx, item: card.checklist[idx] }
      }
    }
    return null
  }

  async function updateChecklistItem(itemId, patch) {
    const boards = getBoardState()
    const snap = snapshotCurrent(boards)
    const located = findChecklistItem(boards, itemId)
    if (located) {
      Object.assign(located.item, patch)
      if ('position' in patch) {
        located.card.checklist.sort((a, b) => a.position - b.position)
      }
    }
    try {
      const { data } = await client.put(`/checklist/${itemId}`, patch)
      const after = findChecklistItem(boards, itemId)
      if (after) {
        Object.assign(after.item, data)
        if ('position' in patch) {
          after.card.checklist.sort((a, b) => a.position - b.position)
        }
      }
      return data
    } catch (err) {
      boards.currentBoard = snap
      toast.error(errorMessage(err, 'could not update checklist item'))
      throw err
    }
  }

  async function removeChecklistItem(itemId) {
    const boards = getBoardState()
    const snap = snapshotCurrent(boards)
    const located = findChecklistItem(boards, itemId)
    if (located) {
      located.card.checklist.splice(located.index, 1)
    }
    try {
      await client.delete(`/checklist/${itemId}`)
    } catch (err) {
      boards.currentBoard = snap
      toast.error(errorMessage(err, 'could not delete checklist item'))
      throw err
    }
  }

  return {
    create,
    update,
    move,
    remove,
    createLabel,
    renameLabel,
    deleteLabel,
    attachLabel,
    detachLabel,
    createChecklistItem,
    updateChecklistItem,
    removeChecklistItem,
  }
})
