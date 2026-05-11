<script setup>
import { computed } from 'vue'
import { marked } from 'marked'
import DOMPurify from 'dompurify'

const props = defineProps({
  source: { type: String, default: '' },
})

// Configure marked once at module scope (idempotent).
marked.setOptions({
  gfm: true,
  breaks: true,
})

// Restrict to a small, safe allow-list. No <script>, no inline event handlers,
// no <img>, no <iframe>, no <style>, no data URIs in href.
const ALLOWED_TAGS = [
  'p',
  'strong',
  'em',
  'ul',
  'ol',
  'li',
  'a',
  'code',
  'pre',
  'blockquote',
  'br',
  'h1',
  'h2',
  'h3',
]

const ALLOWED_ATTR = ['href', 'rel', 'target']

// Force-safe anchors on every render. Registering once at module scope is
// fine — DOMPurify hooks are global to the import.
let hooksRegistered = false
function registerHooksOnce() {
  if (hooksRegistered) return
  hooksRegistered = true
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName === 'A') {
      node.setAttribute('rel', 'noopener noreferrer')
      node.setAttribute('target', '_blank')
    }
  })
}
registerHooksOnce()

const html = computed(() => {
  const raw = marked.parse(props.source || '')
  return DOMPurify.sanitize(raw, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    // Belt-and-braces: DOMPurify already strips these, but be explicit.
    FORBID_TAGS: ['script', 'style', 'img', 'iframe', 'object', 'embed', 'form'],
    FORBID_ATTR: ['style', 'onerror', 'onload', 'onclick', 'onmouseover'],
  })
})
</script>

<template>
  <div class="md-view" v-html="html"></div>
</template>

<style scoped>
.md-view {
  font-size: 0.95rem;
  line-height: 1.55;
  color: var(--ink);
  word-break: break-word;
}
.md-view :deep(p) {
  margin: 0 0 0.65em;
}
.md-view :deep(p:last-child) {
  margin-bottom: 0;
}
.md-view :deep(h1),
.md-view :deep(h2),
.md-view :deep(h3) {
  font-family: 'Bricolage Grotesque', sans-serif;
  font-variation-settings: 'opsz' 28, 'wght' 700;
  letter-spacing: -0.02em;
  margin: 0.8em 0 0.4em;
  line-height: 1.15;
}
.md-view :deep(h1) {
  font-size: 1.35rem;
}
.md-view :deep(h2) {
  font-size: 1.15rem;
}
.md-view :deep(h3) {
  font-size: 1rem;
}
.md-view :deep(ul),
.md-view :deep(ol) {
  margin: 0 0 0.65em;
  padding-left: 1.2em;
}
.md-view :deep(li) {
  margin: 0.1em 0;
}
.md-view :deep(blockquote) {
  margin: 0.5em 0;
  padding: 0.4em 0.8em;
  border-left: 3px solid var(--rule);
  color: var(--ink-soft);
  background: color-mix(in oklab, var(--ink) 3%, transparent);
  border-radius: 0 8px 8px 0;
}
.md-view :deep(code) {
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-size: 0.86em;
  background: var(--paper-2);
  border: 1px solid var(--rule);
  padding: 0.05em 0.35em;
  border-radius: 5px;
}
.md-view :deep(pre) {
  background: var(--paper-2);
  border: 1px solid var(--rule);
  padding: 0.7em 0.85em;
  border-radius: 8px;
  overflow-x: auto;
  margin: 0.5em 0;
}
.md-view :deep(pre code) {
  background: transparent;
  border: none;
  padding: 0;
  font-size: 0.85em;
}
.md-view :deep(a) {
  color: var(--accent-deep);
  text-decoration: none;
  border-bottom: 1px solid color-mix(in oklab, var(--accent-deep) 35%, transparent);
}
[data-theme='dark'] .md-view :deep(a) {
  color: var(--accent);
  border-bottom-color: color-mix(in oklab, var(--accent) 45%, transparent);
}
.md-view :deep(a:hover) {
  border-bottom-color: currentColor;
}
.md-view :deep(strong) {
  font-weight: 700;
}
</style>
