import { ref } from 'vue'

// Singleton, module-scoped queue. All consumers see the same toasts.
const toasts = ref([])

const DEFAULT_TTL = 3000
let nextId = 1

function push(kind, message, ttl = DEFAULT_TTL) {
  const id = nextId++
  toasts.value.push({ id, kind, message })
  // Auto-dismiss after ttl.
  setTimeout(() => dismiss(id), ttl)
  return id
}

function dismiss(id) {
  const i = toasts.value.findIndex((t) => t.id === id)
  if (i !== -1) toasts.value.splice(i, 1)
}

export function useToast() {
  return {
    toasts,
    success: (message) => push('success', message),
    error: (message) => push('error', message),
    dismiss,
  }
}
