<script setup>
import { ref, computed } from 'vue'
import MarkdownView from './MarkdownView.vue'

const props = defineProps({
  modelValue: { type: String, default: '' },
  rows: { type: Number, default: 8 },
  placeholder: { type: String, default: 'add a description… markdown supported' },
})

const emit = defineEmits(['update:modelValue'])

const tab = ref('write') // 'write' | 'preview'

const value = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v),
})

function selectTab(name) {
  tab.value = name
}
</script>

<template>
  <div class="md-editor">
    <div class="md-tabs" role="tablist">
      <button
        type="button"
        role="tab"
        :aria-selected="tab === 'write'"
        :class="['md-tab', { active: tab === 'write' }]"
        @click="selectTab('write')"
      >
        write
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="tab === 'preview'"
        :class="['md-tab', { active: tab === 'preview' }]"
        @click="selectTab('preview')"
      >
        preview
      </button>
    </div>
    <div class="md-body">
      <textarea
        v-if="tab === 'write'"
        v-model="value"
        :rows="rows"
        :placeholder="placeholder"
        class="md-textarea"
      ></textarea>
      <div v-else class="md-preview">
        <MarkdownView v-if="value && value.trim().length > 0" :source="value" />
        <p v-else class="md-empty">nothing to preview yet.</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.md-editor {
  display: flex;
  flex-direction: column;
  border: 1.5px solid var(--rule);
  background: var(--paper-2);
  border-radius: 10px;
  overflow: hidden;
  transition: border-color 160ms ease, box-shadow 160ms ease;
}
.md-editor:focus-within {
  border-color: var(--accent);
  box-shadow: 0 0 0 3px color-mix(in oklab, var(--accent) 18%, transparent);
}

.md-tabs {
  display: flex;
  gap: 0;
  background: var(--paper-2);
  border-bottom: 1px solid var(--rule);
  padding: 0.25rem 0.25rem 0;
}
.md-tab {
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-size: 0.72rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ink-muted);
  background: transparent;
  border: none;
  padding: 0.45rem 0.9rem;
  cursor: pointer;
  border-radius: 8px 8px 0 0;
  transition: color 140ms ease, background 140ms ease;
}
.md-tab:hover {
  color: var(--ink);
}
.md-tab.active {
  color: var(--ink);
  background: var(--paper);
  box-shadow: inset 0 -1px 0 var(--paper);
}

.md-body {
  background: var(--paper);
  display: flex;
}
.md-textarea {
  flex: 1;
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-size: 0.88rem;
  line-height: 1.5;
  color: var(--ink);
  background: var(--paper);
  border: none;
  padding: 0.75rem 0.85rem;
  outline: none;
  resize: vertical;
  min-height: 8rem;
  width: 100%;
}
.md-textarea::placeholder {
  color: var(--ink-faint);
}

.md-preview {
  flex: 1;
  padding: 0.75rem 0.95rem;
  min-height: 8rem;
}
.md-empty {
  color: var(--ink-faint);
  font-style: italic;
  font-size: 0.9rem;
}
</style>
