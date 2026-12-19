<script setup lang="ts">
import { ref, shallowRef, computed, watch, getCurrentInstance } from 'vue';
import { useNeuId, nextNeuId } from '../internal/id';
import { useMedia } from '../internal/media';
import FlyoutPanel from '../internal/FlyoutPanel.vue';
import MegaPanel from './MegaPanel.vue';
import type {
  NeuMegaMenuItem,
  NeuMegaMenuItemTemplateContext,
  NeuMegaMenuLeaf,
  NeuMegaMenuOrientation,
} from './types';
import { useNavigation } from '../internal/navigation';
import { safeUrl } from '../internal/url';
import DefaultItem from './DefaultItem.vue';
import type { NeuTextDirection } from '../internal/neu-roving-menu-controller';
const { href, navigate } = useNavigation();
interface ValidatedMegaMenu {
  roots: readonly NeuMegaMenuItem[];
  invalid: ReadonlySet<string>;
}
const props = withDefaults(
  defineProps<{
    id?: string;
    items?: readonly NeuMegaMenuItem[];
    orientation?: NeuMegaMenuOrientation;
    breakpoint?: string;
    scrollHeight?: string;
    disabled?: boolean;
    ariaLabel?: string;
    ariaLabelledBy?: string | null;
    menuButtonAriaLabel?: string;
    direction?: NeuTextDirection;
  }>(),
  {
    items: () => [],
    orientation: 'horizontal',
    breakpoint: '960px',
    scrollHeight: 'min(28rem, 70vh)',
    disabled: false,
    ariaLabel: 'Main navigation',
    ariaLabelledBy: null,
    menuButtonAriaLabel: 'Toggle navigation',
    direction: 'ltr',
  },
);
const dispatch = defineEmits<{
  itemClick: [NeuMegaMenuItem | NeuMegaMenuLeaf];
  mobileActiveChange: [boolean];
}>();
const host = ref<HTMLElement>(),
  menuButton = ref<HTMLButtonElement>();
const generatedId = useNeuId('neu-mega-menu-');
const mobile = useMedia(() => '(max-width: ' + props.breakpoint + ')');
const openKey = ref<string | null>(null);
const app = getCurrentInstance()!.appContext.app;
const warned = new Set<string>();
const mobileOpen = shallowRef(false);
const rootListId = computed(() => `${props.id ?? generatedId}-list`);
const validated = computed<ValidatedMegaMenu>(() => validate(props.items));
const openRoot = computed(
  () =>
    validated.value.roots.find(
      (root) =>
        root.kind === 'panel' &&
        root.key === openKey.value &&
        !root.disabled &&
        !props.disabled &&
        !invalid('root/' + root.key),
    ) as Extract<NeuMegaMenuItem, { kind: 'panel' }> | undefined,
);
function templateContext(
  item: NeuMegaMenuItem | NeuMegaMenuLeaf,
  index: number,
  level: 0 | 3,
): NeuMegaMenuItemTemplateContext {
  return { $implicit: item, index, level, active: !!item.active };
}
function panelId(key: string): string {
  return `${props.id ?? generatedId}-panel-${encodeURIComponent(key)}`;
}
function invalid(path: string): boolean {
  return validated.value.invalid.has(path);
}
function invalidLeaf(root: string, column: string, group: string, leaf: string): boolean {
  const base = `root/${root}/column/${column}`;
  return (
    invalid(`root/${root}`) ||
    invalid(base) ||
    invalid(`${base}/group/${group}`) ||
    invalid(`${base}/group/${group}/leaf/${leaf}`)
  );
}
function isOpen(root: NeuMegaMenuItem): boolean {
  return openRoot.value?.key === root.key;
}
function toggleRoot(root: NeuMegaMenuItem): void {
  if (root.kind !== 'panel' || props.disabled || root.disabled || invalid('root/' + root.key)) return;
  openKey.value = openRoot.value?.key === root.key ? null : root.key;
}
function onRootMouseenter(root: NeuMegaMenuItem): void {
  if (
    !mobile.value &&
    openRoot.value &&
    root.kind === 'panel' &&
    !root.disabled &&
    !props.disabled &&
    !invalid('root/' + root.key)
  ) {
    openKey.value = root.key;
  }
}
function onRootKeydown(event: KeyboardEvent, root: NeuMegaMenuItem): void {
  if (event.key === 'Escape' && openRoot.value) {
    event.preventDefault();
    close(true);
  } else if (
    event.key === 'Tab' &&
    !event.shiftKey &&
    !mobile.value &&
    openRoot.value?.key === root.key
  ) {
    const first = panelElement()?.querySelector<HTMLElement>('a, button:not([disabled])');
    if (first) {
      event.preventDefault();
      first.focus();
    }
  }
}
function onPanelKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && mobile.value) {
    event.preventDefault();
    event.stopPropagation();
    close(true);
  }
}
function onOverlayKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && openRoot.value) {
    event.preventDefault();
    close(true);
  }
}
function onMobileEscape(event: Event): void {
  if (!mobileOpen.value) return;
  event.preventDefault();
  mobileOpen.value = false;
  dispatch('mobileActiveChange', false);
  close();
  menuButton.value?.focus();
}
function toggleMobile(): void {
  if (props.disabled) return;
  const next = !mobileOpen.value;
  mobileOpen.value = next;
  dispatch('mobileActiveChange', next);
  if (!next) close();
}
function activate(item: NeuMegaMenuItem | NeuMegaMenuLeaf, event: MouseEvent): void {
  if (props.disabled || item.disabled) return;
  if (item.kind === 'command') item.command({ originalEvent: event, item });
  if (item.kind !== 'panel') dispatch('itemClick', item);
  close();
}
function panelElement(): HTMLElement | null {
  const root = openRoot.value;
  return root ? host.value!.ownerDocument.getElementById(panelId(root.key)) : null;
}
function validate(items: readonly NeuMegaMenuItem[]): ValidatedMegaMenu {
  const roots = items.filter((item) => item.visible !== false);
  const invalid = new Set<string>();
  const checkSiblings = (entries: readonly { key: string }[], prefix: string): void => {
    const seen = new Set<string>();
    for (const entry of entries) {
      const path = `${prefix}/${entry.key}`;
      if (seen.has(entry.key)) {
        invalid.add(path);
        diagnose(`duplicate:${path}`, `Duplicate sibling key "${entry.key}" at ${prefix}`);
      }
      seen.add(entry.key);
    }
  };
  checkSiblings(roots, 'root');
  for (const root of roots) {
    const rootPath = `root/${root.key}`;
    if (root.kind === 'panel') {
      if (hasActionConflict(root))
        diagnose(
          `dual:${rootPath}`,
          `Panel root "${root.key}" also has an action; panel takes precedence`,
        );
      const columns = root.panel?.columns ?? [];
      checkSiblings(columns, `${rootPath}/column`);
      for (const column of columns) {
        const columnPath = `${rootPath}/column/${column.key}`;
        checkSiblings(column.groups, `${columnPath}/group`);
        for (const group of column.groups) {
          const groupPath = `${columnPath}/group/${group.key}`;
          checkSiblings(group.items, `${groupPath}/leaf`);
          for (const leaf of group.items) {
            if (hasActionConflict(leaf)) {
              const path = `${groupPath}/leaf/${leaf.key}`;
              invalid.add(path);
              diagnose(`dual:${path}`, `Leaf "${leaf.key}" has conflicting actions`);
            }
          }
        }
      }
    } else if (hasActionConflict(root)) {
      invalid.add(rootPath);
      diagnose(`dual:${rootPath}`, `Root "${root.key}" has conflicting actions`);
    }
  }
  return { roots, invalid };
}
function hasActionConflict(item: NeuMegaMenuItem | NeuMegaMenuLeaf): boolean {
  const value = item as unknown as Record<string, unknown>;
  const actions = [
    value['routerLink'] != null,
    value['url'] != null,
    typeof value['command'] === 'function',
  ];
  return actions.filter(Boolean).length !== (item.kind === 'panel' ? 0 : 1);
}
function diagnose(code: string, message: string): void {
  if (!import.meta.env.DEV || warned.has(code)) return;
  warned.add(code);
  console.warn(`NeuMegaMenu: ${message}`);
}
watch([() => props.items, () => props.disabled], ([items, disabled]) => {
  const key = openKey.value;
  if (
    disabled ||
    !key ||
    items.filter((item) => item.key === key && item.visible !== false).length !== 1 ||
    !items.some(
      (item) => item.key === key && item.visible !== false && item.kind === 'panel' && !item.disabled,
    )
  )
    openKey.value = null;
});
const origin = computed(() =>
  Array.from(host.value?.querySelectorAll<HTMLButtonElement>('[data-neu-mega-key]') ?? []).find(
    (el) => el.dataset.neuMegaKey === openRoot.value?.key,
  ),
);
const paneId = ref('');
watch(
  () => !mobile.value && !!openRoot.value,
  (shown, _, cleanup) => {
    if (!shown) return;
    paneId.value = nextNeuId(app, 'cdk-overlay-');
    const outside = (e: PointerEvent) => {
      if (!host.value?.contains(e.target as Node) && !panelElement()?.contains(e.target as Node))
        close();
    };
    document.addEventListener('pointerdown', outside);
    cleanup(() => document.removeEventListener('pointerdown', outside));
  },
);
function close(restoreFocus = false) {
  if (!openRoot.value?.key) return;
  const trigger = origin.value;
  openKey.value = null;
  if (restoreFocus) trigger?.focus();
}
defineExpose({ close });
</script>
<template>
  <neu-mega-menu
    class="neu-mega-menu"
    ref="host"
    :class="[
      'neu-mega-menu--' + orientation,
      {
        'neu-mega-menu--mobile': mobile,
        'neu-mega-menu--mobile-active': mobileOpen,
        'neu-mega-menu--disabled': disabled,
      },
    ]"
    :dir="direction"
    ><nav
      class="neu-mega-menu__nav"
      :aria-label="ariaLabel"
      :aria-labelledby="ariaLabelledBy ?? undefined"
      ><template v-if="$slots.start"
        ><div class="neu-mega-menu__start"><slot name="start" /></div></template
      ><template v-if="mobile"
        ><button
          class="neu-mega-menu__toggle"
          type="button"
          :aria-label="menuButtonAriaLabel"
          :aria-expanded="mobileOpen"
          :aria-controls="rootListId"
          :disabled="disabled"
          @click="toggleMobile()"
          @keydown.esc="onMobileEscape($event)"
          ref="menuButton"
          ><span aria-hidden="true">☰</span></button
        ></template
      ><ul class="neu-mega-menu__root-list" :id="rootListId" :hidden="mobile && !mobileOpen"
        ><template
          v-for="(root, rootIndex) in validated.roots"
          :key="invalid('root/' + root.key) ? 'invalid-root-' + rootIndex : root.key"
          ><li
            class="neu-mega-menu__root-item"
            :class="{ 'neu-mega-menu__root-item--open': isOpen(root) }"
            ><template v-if="root.kind === 'panel'"
              ><button
                cdkoverlayorigin=""
                class="neu-mega-menu__root-action"
                type="button"
                :data-neu-mega-key="root.key"
                :disabled="disabled || root.disabled || invalid('root/' + root.key)"
                :title="root.tooltip ?? undefined"
                :aria-expanded="isOpen(root)"
                :aria-controls="panelId(root.key)"
                :class="{ 'neu-mega-menu__root-action--active': root.active }"
                @click="toggleRoot(root)"
                @mouseenter="onRootMouseenter(root)"
                @keydown="onRootKeydown($event, root)"
                ><slot name="item" v-bind="templateContext(root, rootIndex, 0)"
                  ><DefaultItem :item="root" /></slot
                ><svg
                  class="neu-mega-menu__chevron"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="6 9 12 15 18 9" /></svg></button
              ><template v-if="mobile && isOpen(root)"
                ><MegaPanel
                  :root="root"
                  :panel-id="panelId"
                  :invalid-leaf="invalidLeaf"
                  :direction="direction"
                  :scroll-height="scrollHeight"
                  :disabled="disabled"
                  :activate="activate"
                  :template-context="templateContext"
                  @keydown="onPanelKeydown"
                  ><template v-if="$slots.item" #item="ctx"
                    ><slot name="item" v-bind="ctx" /></template></MegaPanel></template></template
            ><template
              v-else-if="
                root.kind === 'link' && !disabled && !root.disabled && !invalid('root/' + root.key)
              "
              ><template v-if="root.routerLink != null"
                ><a
                  class="neu-mega-menu__root-action"
                  :href="href(root.routerLink)"
                  :title="root.tooltip ?? undefined"
                  :aria-current="root.active ? 'page' : undefined"
                  :class="{ 'neu-mega-menu__root-action--active': root.active }"
                  @click="
                    activate(root, $event);
                    navigate($event, root.routerLink!);
                  "
                  ><slot name="item" v-bind="templateContext(root, rootIndex, 0)"
                    ><DefaultItem :item="root" /></slot></a></template
              ><template v-else
                ><a
                  class="neu-mega-menu__root-action"
                  :href="safeUrl(root.url!)"
                  :target="String(root.target)"
                  :rel="String(root.rel)"
                  :title="root.tooltip ?? undefined"
                  :aria-current="root.active ? 'page' : undefined"
                  :class="{ 'neu-mega-menu__root-action--active': root.active }"
                  @click="activate(root, $event)"
                  ><slot name="item" v-bind="templateContext(root, rootIndex, 0)"
                    ><DefaultItem :item="root" /></slot></a></template></template
            ><template v-else-if="root.kind === 'command' && !invalid('root/' + root.key)"
              ><button
                class="neu-mega-menu__root-action"
                type="button"
                :disabled="disabled || root.disabled"
                :title="root.tooltip ?? undefined"
                @click="activate(root, $event)"
                ><slot name="item" v-bind="templateContext(root, rootIndex, 0)"
                  ><DefaultItem :item="root" /></slot></button></template
            ><template v-else
              ><span
                class="neu-mega-menu__root-action neu-mega-menu__root-action--disabled"
                aria-disabled="true"
                ><slot name="item" v-bind="templateContext(root, rootIndex, 0)"
                  ><DefaultItem :item="root" /></slot></span></template></li></template></ul
      ><template v-if="$slots.end"
        ><div class="neu-mega-menu__end"><slot name="end" /></div></template></nav
    ><FlyoutPanel
      v-if="!mobile && openRoot && origin"
      :origin="origin"
      :id="paneId"
      :side="orientation === 'vertical'"
      :rtl="direction === 'rtl'"
      :gap="8"
      :margin="8"
      @keyboard="onOverlayKeydown"
      ><MegaPanel
        :root="openRoot"
        :panel-id="panelId"
        :invalid-leaf="invalidLeaf"
        :direction="direction"
        :scroll-height="scrollHeight"
        :disabled="disabled"
        :activate="activate"
        :template-context="templateContext"
        @keydown="onPanelKeydown"
        ><template v-if="$slots.item" #item="ctx"
          ><slot name="item" v-bind="ctx" /></template></MegaPanel></FlyoutPanel
  ></neu-mega-menu>
</template>
<style lang="scss" src="./neu-mega-menu.component.scss"></style>
