import { ref, watch } from 'vue'

const STORAGE_KEY = 'stack:theme'

function readInitial() {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.getAttribute('data-theme')
    if (attr === 'light' || attr === 'dark') return attr
  }
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {}
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  return 'light'
}

const theme = ref(readInitial())

watch(
  theme,
  (val) => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', val)
    }
    try {
      localStorage.setItem(STORAGE_KEY, val)
    } catch {}
  },
  { immediate: true },
)

export function useTheme() {
  function toggle() {
    theme.value = theme.value === 'dark' ? 'light' : 'dark'
  }
  function set(next) {
    if (next === 'light' || next === 'dark') theme.value = next
  }
  return { theme, toggle, set }
}
