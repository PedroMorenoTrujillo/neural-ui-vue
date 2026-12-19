<script setup lang="ts">
import { computed, ref, inject, onMounted, onBeforeUnmount } from 'vue';
const props = withDefaults(
  defineProps<{
    code?: string;
    density?: 'compact' | 'normal' | 'relaxed';
    wrap?: boolean;
    lang?: string;
    language?: string;
    copyLabel?: string;
    copiedLabel?: string;
    copyAriaLabel?: string;
    copiedAriaLabel?: string;
  }>(),
  { code: '', density: 'normal', lang: '', language: '' },
);
import { writeClipboardText } from './neu-clipboard';
import { NEURAL_LOCALE } from '../foundation/locale';
const locale = inject(NEURAL_LOCALE, 'en');
const browser = typeof document !== 'undefined';
let disposed = false,
  observer: MutationObserver | undefined;
const displayLang = computed(() => {
  const explicit = props.lang;
  if (explicit) return explicit;
  const id = props.language.toLowerCase().trim();
  const map: Record<string, string> = {
    typescript: 'TypeScript',
    javascript: 'JavaScript',
    ts: 'TypeScript',
    js: 'JavaScript',
    scss: 'SCSS',
    css: 'CSS',
    less: 'Less',
    html: 'HTML',
    xml: 'XML',
    bash: 'Bash',
    shell: 'Shell',
    sh: 'Shell',
    json: 'JSON',
    yaml: 'YAML',
    yml: 'YAML',
    angular: 'Angular',
    jsx: 'JSX',
    tsx: 'TSX',
  };
  return map[id] ?? (id ? id.toUpperCase() : 'TypeScript');
});
const localeLabels = ref(_getLocaleLabels());

const resolvedCopyLabel = computed(
  () => _resolveInputLabel(props.copyLabel) ?? localeLabels.value.copyLabel,
);

const resolvedCopiedLabel = computed(
  () => _resolveInputLabel(props.copiedLabel) ?? localeLabels.value.copiedLabel,
);

const resolvedCopyAriaLabel = computed(
  () => _resolveInputLabel(props.copyAriaLabel) ?? localeLabels.value.copyAriaLabel,
);

const resolvedCopiedAriaLabel = computed(
  () => _resolveInputLabel(props.copiedAriaLabel) ?? localeLabels.value.copiedAriaLabel,
);

const copied = ref(false);
let _copyTimer: undefined | ReturnType<typeof setTimeout>;
function copy(): void {
  if (!browser || disposed) return;
  const text = props.code;
  const write = writeClipboardText(document, text);
  if (write) {
    void write.then(() => _markCopied()).catch(() => _copyWithTextarea(text));
  } else {
    _copyWithTextarea(text);
  }
}

function _copyWithTextarea(text: string): void {
  if (disposed) return;
  const previousFocus = document.activeElement as HTMLElement | null;
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  try {
    if (document.execCommand?.('copy')) _markCopied();
  } catch {
    // The component stays in its idle state when both copy mechanisms fail.
  } finally {
    document.body.removeChild(ta);
    previousFocus?.focus();
  }
}

function _markCopied(): void {
  if (disposed) return;
  copied.value = true;
  clearTimeout(_copyTimer);
  _copyTimer = setTimeout(() => {
    _copyTimer = undefined;
    if (!disposed) copied.value = false;
  }, 2000);
}

function _getLocaleLabels(): {
  copyLabel: string;
  copiedLabel: string;
  copyAriaLabel: string;
  copiedAriaLabel: string;
} {
  const lang = (browser ? document.documentElement.lang : locale).toLowerCase();

  if (lang.startsWith('es')) {
    return {
      copyLabel: 'Copiar',
      copiedLabel: 'Copiado',
      copyAriaLabel: 'Copiar código',
      copiedAriaLabel: 'Código copiado',
    };
  }

  return {
    copyLabel: 'Copy',
    copiedLabel: 'Copied',
    copyAriaLabel: 'Copy code',
    copiedAriaLabel: 'Code copied',
  };
}

function _resolveInputLabel(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? value : undefined;
}
onMounted(() => {
  if (typeof MutationObserver !== 'undefined') {
    observer = new MutationObserver(() => (localeLabels.value = _getLocaleLabels()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }
});
onBeforeUnmount(() => {
  disposed = true;
  clearTimeout(_copyTimer);
  observer?.disconnect();
});
defineExpose({ copy });
</script>
<template>
  <neu-code-block
    ><div
      class="neu-code-block"
      :class="{
        'neu-code-block--density-compact': density === 'compact',
        'neu-code-block--density-relaxed': density === 'relaxed',
        'neu-code-block--wrap': wrap,
      }"
      ><div class="neu-code-block__header"
        ><div class="neu-code-block__dots" aria-hidden="true"><span /><span /><span /></div
        ><span class="neu-code-block__lang">{{ displayLang }}</span
        ><button
          class="neu-code-block__copy"
          type="button"
          :aria-label="copied ? resolvedCopiedAriaLabel : resolvedCopyAriaLabel"
          @click="copy"
          ><svg
            v-if="copied"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <polyline points="20 6 9 17 4 12" /></svg
          ><svg
            v-else
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
            <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" /></svg
          >{{ ' ' + (copied ? resolvedCopiedLabel : resolvedCopyLabel) + ' ' }}</button
        ><span class="neu-code-block__status" role="status" aria-live="polite">{{
          copied ? resolvedCopiedLabel : ''
        }}</span></div
      ><pre
        class="neu-code-block__pre"
        dir="ltr"
        tabindex="0"
      ><code class="neu-code-block__code">{{code}}</code></pre>
    </div></neu-code-block
  >
</template>
<style lang="scss" src="./neu-code-block.component.scss"></style>
