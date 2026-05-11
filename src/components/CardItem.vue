<script setup>
import { computed } from 'vue'

const props = defineProps({
  card: { type: Object, required: true },
})

const emit = defineEmits(['open'])

const MAX_VISIBLE_LABELS = 3

const visibleLabels = computed(() => {
  const labels = props.card.labels || []
  return labels.slice(0, MAX_VISIBLE_LABELS)
})

const extraLabelCount = computed(() => {
  const labels = props.card.labels || []
  return Math.max(0, labels.length - MAX_VISIBLE_LABELS)
})

const hasChecklist = computed(() => {
  const cl = props.card.checklist || []
  return cl.length > 0
})

const checklistProgress = computed(() => {
  const cl = props.card.checklist || []
  const done = cl.filter((i) => i.done === 1).length
  return `${done}/${cl.length}`
})

const checklistAllDone = computed(() => {
  const cl = props.card.checklist || []
  return cl.length > 0 && cl.every((i) => i.done === 1)
})

// Date helpers — no library; use Intl + local-Date arithmetic.
function parseDateString(s) {
  // Spec: YYYY-MM-DD strings. Parse as a *local* date (avoid TZ shifts).
  if (!s || typeof s !== 'string') return null
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!m) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return Number.isNaN(d.getTime()) ? null : d
}

function startOfDay(d) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

const dueDate = computed(() => parseDateString(props.card.due_date))

const dueStatus = computed(() => {
  const d = dueDate.value
  if (!d) return null
  const today = startOfDay(new Date())
  const target = startOfDay(d)
  const diffDays = Math.round((target - today) / (1000 * 60 * 60 * 24))
  if (diffDays < 0) return 'overdue'
  if (diffDays <= 2) return 'near'
  return 'future'
})

const dueChipText = computed(() => {
  const d = dueDate.value
  if (!d) return ''
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
  }).format(d)
})

function open() {
  emit('open', props.card.id)
}

function onKey(e) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    open()
  }
}
</script>

<template>
  <article
    class="card-item"
    role="button"
    tabindex="0"
    :aria-label="`open card ${card.title}`"
    @click="open"
    @keydown="onKey"
  >
    <div v-if="visibleLabels.length > 0" class="card-labels">
      <span
        v-for="l in visibleLabels"
        :key="l.id"
        class="card-label"
        :style="{ background: `var(--${l.color})` }"
        :title="l.name"
      >
        {{ l.name }}
      </span>
      <span v-if="extraLabelCount > 0" class="card-label-more" :title="`${extraLabelCount} more label(s)`">
        +{{ extraLabelCount }}
      </span>
    </div>

    <h3 class="card-title">{{ card.title }}</h3>

    <div v-if="dueChipText || hasChecklist" class="card-meta">
      <span
        v-if="dueChipText"
        class="card-chip card-due"
        :class="`card-due--${dueStatus}`"
        :title="card.due_date"
      >
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="2.5" y="3.5" width="11" height="10" rx="1.5" />
          <path d="M2.5 6.5h11M5.5 2v2M10.5 2v2" />
        </svg>
        {{ dueChipText }}
      </span>
      <span
        v-if="hasChecklist"
        class="card-chip card-checklist"
        :class="{ done: checklistAllDone }"
        :title="`${checklistProgress} checklist items`"
      >
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="2.5" y="2.5" width="11" height="11" rx="1.5" />
          <path d="M5 8l2 2 4-4" />
        </svg>
        {{ checklistProgress }}
      </span>
    </div>
  </article>
</template>

<style scoped>
.card-item {
  background: var(--paper);
  border: 1px solid var(--rule);
  border-radius: 10px;
  padding: 0.65rem 0.8rem 0.7rem;
  box-shadow: var(--shadow-card);
  cursor: grab;
  user-select: none;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  text-align: left;
  transition: transform 140ms ease, box-shadow 200ms ease, border-color 160ms ease;
}
.card-item:hover {
  transform: translateY(-1px);
  box-shadow: var(--shadow-card-hover);
  border-color: var(--column-edge);
}
.card-item:active { cursor: grabbing; }
.card-item:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.card-labels {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
}
.card-label {
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: -0.005em;
  padding: 0.1rem 0.45rem;
  border-radius: 999px;
  color: #1b1a26;
  max-width: 120px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.06);
}
.card-label-more {
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.7rem;
  color: var(--ink-muted);
  background: var(--paper-2);
  border: 1px solid var(--rule);
  padding: 0.1rem 0.4rem;
  border-radius: 999px;
}

.card-title {
  font-family: 'Bricolage Grotesque', sans-serif;
  font-variation-settings: 'opsz' 18, 'wght' 600;
  font-size: 0.95rem;
  letter-spacing: -0.01em;
  line-height: 1.25;
  margin: 0;
  color: var(--ink);
  word-break: break-word;
}

.card-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  margin-top: 0.05rem;
}
.card-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.7rem;
  letter-spacing: 0.02em;
  padding: 0.12rem 0.45rem;
  border-radius: 999px;
  background: var(--paper-2);
  color: var(--ink-muted);
  border: 1px solid var(--rule);
}
.card-chip svg { width: 11px; height: 11px; }

/* Due-date variants */
.card-due--future {
  /* default neutral chip */
}
.card-due--near {
  background: color-mix(in oklab, var(--warn) 18%, var(--paper));
  color: var(--warn);
  border-color: color-mix(in oklab, var(--warn) 35%, transparent);
}
.card-due--overdue {
  background: var(--accent-soft);
  color: var(--accent-deep);
  border-color: color-mix(in oklab, var(--accent) 40%, transparent);
  font-weight: 700;
}
[data-theme='dark'] .card-due--overdue { color: var(--accent); }

.card-checklist.done {
  background: var(--good-soft);
  color: var(--good);
  border-color: color-mix(in oklab, var(--good) 35%, transparent);
}
</style>
