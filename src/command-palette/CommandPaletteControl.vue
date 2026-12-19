<script setup lang="ts">
import { shallowRef, ref, computed, inject, onMounted, onBeforeUnmount } from 'vue';
import { vNeuFocusTrap, vNeuModalFocus } from '../focus-trap/directives';
import { vLiveValue } from '../internal/native-state';
import { NEURAL_LOCALE } from '../foundation/locale';
import { useNeuId } from '../internal/id';
import { useNavigation } from '../internal/navigation';
import { safeUrl } from '../internal/url';
import { useScrollBlock } from '../internal/scroll-block';
import type { NeuCommand, NeuCommandAction, NeuCommandRouterLink, NeuCommandLink } from './types';
import {
  firstEnabledId,
  groupCommands,
  nextEnabledId,
  prepareCommands,
  searchCommands,
} from './neu-command-palette.engine';
const props = withDefaults(defineProps<{ commands?: readonly NeuCommand[] }>(), { commands: () => [] });
const dispatch = defineEmits<{ commandAction: [NeuCommandAction] }>();
const locale = inject(NEURAL_LOCALE, 'en'),
  browser = typeof window !== 'undefined';
const resultsId = useNeuId('neu-command-results-'),
  searchId = useNeuId('neu-command-search-');
const { href, navigate } = useNavigation();
const scrollStrategy = useScrollBlock();
function resultControls() {
  return Array.from(
    document.getElementById(resultsId)?.querySelectorAll<HTMLElement>('[data-command-id]') ?? [],
  );
}
function navigateRouter(event: MouseEvent, link: string | unknown[], command: NeuCommandRouterLink) {
  onLinkClick(event, command);
  navigate(event, link);
}
function text(en: string, es: string): string {
  return locale.toLowerCase().startsWith('es') ? es : en;
}
const opened = shallowRef(false);
const query = shallowRef('');
const activeId = shallowRef<string | null>(null);
const prepared = computed(() => prepareCommands(props.commands));
const matches = computed(() => searchCommands(prepared.value, query.value));
const groups = computed(() => groupCommands(matches.value));
const highlightedId = computed(() => {
  const active = activeId.value;
  const results = matches.value;
  return results.some((entry) => entry.command.id === active && !entry.command.disabled)
    ? active
    : firstEnabledId(results);
});
let destroyed = false;
const shortcutListener = (event: KeyboardEvent): void => {
  if (event.defaultPrevented) return;
  if (!(event.metaKey || event.ctrlKey) || event.altKey || event.key.toLowerCase() !== 'k') return;
  if (!opened.value && isEditable(event.target)) return;
  event.preventDefault();
  if (opened.value) close();
  else open();
};
function open(): void {
  if (!browser || destroyed || opened.value) return;
  query.value = '';
  activeId.value = null;
  opened.value = true;
  scrollStrategy.enable();
}
function close(): void {
  if (!opened.value) return;
  opened.value = false;
  query.value = '';
  activeId.value = null;
  scrollStrategy.disable();
}
function onQueryInput(event: Event): void {
  const target = event.target;
  if (!(target instanceof HTMLInputElement)) return;
  query.value = target.value;
  activeId.value = null;
}
function onSearchKeydown(event: KeyboardEvent): void {
  switch (event.key) {
    case 'ArrowDown':
      event.preventDefault();
      moveHighlight(1);
      break;
    case 'ArrowUp':
      event.preventDefault();
      moveHighlight(-1);
      break;
    case 'Home':
    case 'End':
      event.preventDefault();
      focusBoundary(event.key === 'Home');
      break;
    case 'Enter':
      event.preventDefault();
      clickHighlighted();
      break;
  }
}
function onResultKeydown(event: KeyboardEvent, id: string): void {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    activeId.value = id;
    moveHighlight(event.key === 'ArrowDown' ? 1 : -1);
  } else if (event.key === 'Home' || event.key === 'End') {
    event.preventDefault();
    focusBoundary(event.key === 'Home');
  }
}
function highlight(id: string): void {
  if (matches.value.some((entry) => entry.command.id === id && !entry.command.disabled))
    activeId.value = id;
}
function activateAction(command: NeuCommandAction): void {
  if (!opened.value || command.disabled) return;
  try {
    dispatch('commandAction', command);
  } finally {
    close();
  }
}
function onLinkClick(event: MouseEvent, command: NeuCommandRouterLink | NeuCommandLink): void {
  if (command.disabled || !opened.value) {
    event.preventDefault();
    return;
  }
  const currentContext = command.kind === 'router' || !command.target || command.target === '_self';
  if (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey &&
    currentContext
  )
    close();
}
function moveHighlight(direction: 1 | -1): void {
  const next = nextEnabledId(matches.value, highlightedId.value, direction);
  activeId.value = next;
  focusResult(next);
}
function focusBoundary(first: boolean): void {
  const enabled = matches.value.filter((entry) => !entry.command.disabled);
  const id = (first ? enabled[0] : enabled[enabled.length - 1])?.command.id ?? null;
  activeId.value = id;
  focusResult(id);
}
function clickHighlighted(): void {
  const id = highlightedId.value;
  if (!id) return;
  resultControls()
    .find((el) => el.dataset.commandId === id)
    ?.click();
}
function focusResult(id: string | null): void {
  if (!id) return;
  resultControls()
    .find((el) => el.dataset.commandId === id)
    ?.focus();
}
function isEditable(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    !!target.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')
  );
}
onMounted(() => document.addEventListener('keydown', shortcutListener));
onBeforeUnmount(() => {
  destroyed = true;
  document.removeEventListener('keydown', shortcutListener);
  scrollStrategy.disable();
});
defineExpose({ open, close });
</script>
<template>
  <neu-command-palette
    ><template v-if="opened"
      ><div class="neu-cp-backdrop" aria-hidden="true" @click="close()" /><div
        class="neu-cmd"
        role="dialog"
        aria-modal="true"
        neufocustrap=""
        neumodalfocus=""
        v-neu-focus-trap
        v-neu-modal-focus="{ initial: '.neu-cmd__input', escape: close }"
        neumodalfocusinitial=".neu-cmd__input"
        :aria-label="text('Command palette', 'Paleta de comandos')"
        ><div class="neu-cmd__search-wrap"
          ><span class="neu-cmd__search-icon" aria-hidden="true">⌕</span
          ><label class="neu-cmd__sr-only" :for="searchId">{{
            text('Search commands', 'Buscar comandos')
          }}</label
          ><input
            class="neu-cmd__input"
            type="search"
            autocomplete="off"
            :id="searchId"
            :placeholder="text('Search commands…', 'Buscar comandos…')"
            :aria-controls="resultsId"
            v-live-value="query"
            @input="onQueryInput($event)"
            @keydown="onSearchKeydown($event)"
          /><kbd class="neu-cmd__esc-hint" aria-hidden="true">ESC</kbd></div
        ><div class="neu-cmd__results" :id="resultsId"
          ><template v-if="matches.length === 0"
            ><p class="neu-cmd__empty" role="status"
              >{{ text('No results for', 'Sin resultados para') }}{{ ' "' }}{{ query }}{{ '"' }}</p
            ></template
          ><template v-else
            ><template v-for="(group, groupIndex) in groups" :key="group.key"
              ><section
                class="neu-cmd__group"
                :aria-labelledby="group.label ? resultsId + '-group-' + groupIndex : undefined"
                ><template v-if="group.label"
                  ><h3 class="neu-cmd__group-label" :id="resultsId + '-group-' + groupIndex">{{
                    group.label
                  }}</h3></template
                ><ul class="neu-cmd__list"
                  ><template v-for="(entry, $index) in group.entries" :key="entry.command.id"
                    ><li
                      v-for="command in [entry.command]"
                      :key="command.id"
                      class="neu-cmd__item"
                      @mouseenter="highlight(command.id)"
                      ><template v-if="command.disabled"
                        ><span class="neu-cmd__action neu-cmd__action--disabled" aria-disabled="true"
                          ><slot
                            name="item"
                            :item="command"
                            :$implicit="command"
                            :index="entry.sourceIndex"
                            ><template v-if="command.icon"
                              ><span class="neu-cmd__item-icon" aria-hidden="true">{{
                                command.icon
                              }}</span></template
                            ><span class="neu-cmd__item-text"
                              ><span class="neu-cmd__item-label">{{ command.label }}</span
                              ><template v-if="command.description"
                                ><span class="neu-cmd__item-description">{{
                                  command.description
                                }}</span></template
                              ></span
                            ><template v-if="command.shortcut"
                              ><kbd class="neu-cmd__item-shortcut" aria-hidden="true">{{
                                command.shortcut
                              }}</kbd></template
                            ></slot
                          ></span
                        ></template
                      ><template v-else-if="command.kind === 'action'"
                        ><button
                          type="button"
                          class="neu-cmd__action"
                          :data-command-id="command.id"
                          :class="{ 'neu-cmd__action--active': highlightedId === command.id }"
                          @focus="highlight(command.id)"
                          @click="activateAction(command)"
                          @keydown="onResultKeydown($event, command.id)"
                          ><slot
                            name="item"
                            :item="command"
                            :$implicit="command"
                            :index="entry.sourceIndex"
                            ><template v-if="command.icon"
                              ><span class="neu-cmd__item-icon" aria-hidden="true">{{
                                command.icon
                              }}</span></template
                            ><span class="neu-cmd__item-text"
                              ><span class="neu-cmd__item-label">{{ command.label }}</span
                              ><template v-if="command.description"
                                ><span class="neu-cmd__item-description">{{
                                  command.description
                                }}</span></template
                              ></span
                            ><template v-if="command.shortcut"
                              ><kbd class="neu-cmd__item-shortcut" aria-hidden="true">{{
                                command.shortcut
                              }}</kbd></template
                            ></slot
                          ></button
                        ></template
                      ><template v-else-if="command.kind === 'router'"
                        ><a
                          class="neu-cmd__action"
                          :href="href(entry.routerCommands!)"
                          :data-command-id="command.id"
                          :class="{ 'neu-cmd__action--active': highlightedId === command.id }"
                          @focus="highlight(command.id)"
                          @keydown="onResultKeydown($event, command.id)"
                          @click.capture="navigateRouter($event, entry.routerCommands!, command)"
                          ><slot
                            name="item"
                            :item="command"
                            :$implicit="command"
                            :index="entry.sourceIndex"
                            ><template v-if="command.icon"
                              ><span class="neu-cmd__item-icon" aria-hidden="true">{{
                                command.icon
                              }}</span></template
                            ><span class="neu-cmd__item-text"
                              ><span class="neu-cmd__item-label">{{ command.label }}</span
                              ><template v-if="command.description"
                                ><span class="neu-cmd__item-description">{{
                                  command.description
                                }}</span></template
                              ></span
                            ><template v-if="command.shortcut"
                              ><kbd class="neu-cmd__item-shortcut" aria-hidden="true">{{
                                command.shortcut
                              }}</kbd></template
                            ></slot
                          ></a
                        ></template
                      ><template v-else
                        ><a
                          class="neu-cmd__action"
                          :href="safeUrl(command.href)"
                          :target="command.target ?? undefined"
                          :data-command-id="command.id"
                          :class="{ 'neu-cmd__action--active': highlightedId === command.id }"
                          @focus="highlight(command.id)"
                          @click="onLinkClick($event, command)"
                          @keydown="onResultKeydown($event, command.id)"
                          ><slot
                            name="item"
                            :item="command"
                            :$implicit="command"
                            :index="entry.sourceIndex"
                            ><template v-if="command.icon"
                              ><span class="neu-cmd__item-icon" aria-hidden="true">{{
                                command.icon
                              }}</span></template
                            ><span class="neu-cmd__item-text"
                              ><span class="neu-cmd__item-label">{{ command.label }}</span
                              ><template v-if="command.description"
                                ><span class="neu-cmd__item-description">{{
                                  command.description
                                }}</span></template
                              ></span
                            ><template v-if="command.shortcut"
                              ><kbd class="neu-cmd__item-shortcut" aria-hidden="true">{{
                                command.shortcut
                              }}</kbd></template
                            ></slot
                          ></a
                        ></template
                      ></li
                    ></template
                  ></ul
                ></section
              ></template
            ></template
          ></div
        ><div class="neu-cmd__footer" aria-hidden="true"
          ><span><kbd>↑↓</kbd>{{ ' ' }}{{ text('navigate', 'navegar') }}</span
          ><span><kbd>↵</kbd>{{ ' ' }}{{ text('activate', 'ejecutar') }}</span
          ><span><kbd>ESC</kbd>{{ ' ' }}{{ text('close', 'cerrar') }}</span></div
        ></div
      ></template
    ></neu-command-palette
  >
</template>
<style lang="scss" src="./neu-command-palette.component.scss"></style>
