<script setup lang="ts">
import { shallowRef, computed, onBeforeUnmount } from 'vue';
import { useNavigation } from '../internal/navigation';
import { safeUrl } from '../internal/url';
import IconOutlet from '../internal/IconOutlet.vue';
import { neuStructuralIconPath, neuSemanticIconText } from '../internal/neu-icon-fallbacks';
import {
  neuIconChevronLeft as iconChevronLeft,
  neuIconChevronRight as iconChevronRight,
  neuIconExternalLink as iconExternalLink,
} from '../internal/neu-semantic-icons';
import { vNeuTooltip } from '../tooltip/tooltip';
import type { NeuNavItem } from './types';
const { href, navigate } = useNavigation();
const props = withDefaults(
  defineProps<{
    items?: NeuNavItem[];
    collapsed?: boolean | undefined;
    collapsible?: boolean;
    ariaLabel?: string;
    expandLabel?: string;
    collapseLabel?: string;
  }>(),
  {
    items: () => [],
    collapsed: undefined,
    collapsible: true,
    ariaLabel: 'Main navigation',
    expandLabel: 'Expand navigation',
    collapseLabel: 'Collapse navigation',
  },
);
const dispatch = defineEmits<{ collapsedChange: [boolean] }>();
const iconFallbackPath = neuStructuralIconPath;
const iconFallbackText = neuSemanticIconText;
const localCollapsed = shallowRef(false);
const isCollapsed = computed(() => props.collapsed ?? localCollapsed.value);
const openGroups = shallowRef<Set<string>>(new Set());
const flyout = shallowRef<{
  item: NeuNavItem;
  top: number;
  left: number | null;
  right?: number | null;
} | null>(null);
let _flyoutTimer: ReturnType<typeof setTimeout> | null = null;
let flyoutTrigger: HTMLElement | null = null;
let restoringFlyoutFocus = false;
function toggleCollapse(): void {
  const next = !isCollapsed.value;
  if (props.collapsed === undefined) localCollapsed.value = next;
  dispatch('collapsedChange', next);
}
function toggleGroup(id: string): void {
  {
    const s = openGroups.value;
    const next = new Set(s);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    openGroups.value = next;
  }
}
function isGroupOpen(id: string): boolean {
  return openGroups.value.has(id);
}
function isCurrentRoute(route: string): boolean {
  if (!route) return false;
  const matches = (item: NeuNavItem): boolean =>
    (item.route === route && !!item.active) || !!item.children?.some(matches);
  return props.items.some(matches);
}
function isGroupActive(item: NeuNavItem): boolean {
  return (
    !!item.active ||
    !!item.children?.some(
      (child) => child.active || child.children?.some((grandchild) => grandchild.active),
    )
  );
}
function onGroupMouseEnter(item: NeuNavItem, event: MouseEvent): void {
  openFlyout(item, event);
}
function onGroupFocusIn(item: NeuNavItem, event: FocusEvent): void {
  if (restoringFlyoutFocus) {
    restoringFlyoutFocus = false;
    return;
  }
  openFlyout(item, event);
}
function openFlyout(item: NeuNavItem, event: Event): void {
  if (!isCollapsed.value || !item.children?.length) return;
  if (_flyoutTimer) {
    clearTimeout(_flyoutTimer);
    _flyoutTimer = null;
  }
  const target = event.currentTarget;
  flyoutTrigger = target instanceof HTMLElement ? target.querySelector('button') : null;
  const triggerRect = flyoutTrigger?.getBoundingClientRect();
  const rect = triggerRect?.width ? triggerRect : (target as HTMLElement).getBoundingClientRect();
  const panelWidth = Math.min(240, Math.max(0, window.innerWidth - 16));
  const maxInset = Math.max(8, window.innerWidth - panelWidth - 14);
  const clampInset = (value: number) => Math.max(8, Math.min(value, maxInset));
  const rtl =
    target instanceof HTMLElement &&
    (target.closest('[dir]')?.getAttribute('dir') === 'rtl' ||
      getComputedStyle(target).direction === 'rtl');
  flyout.value = {
    item,
    top: Math.max(8, Math.min(rect.top, window.innerHeight - 56)),
    left: rtl ? null : clampInset(rect.right),
    right: rtl ? clampInset(window.innerWidth - rect.left) : null,
  };
}
function onGroupMouseLeave(): void {
  if (!isCollapsed.value) return;
  _flyoutTimer = setTimeout(() => (flyout.value = null), 150);
}
function onFlyoutMouseEnter(): void {
  if (_flyoutTimer) {
    clearTimeout(_flyoutTimer);
    _flyoutTimer = null;
  }
}
function onFlyoutMouseLeave(): void {
  _flyoutTimer = setTimeout(() => (flyout.value = null), 150);
}
function closeFlyout(): void {
  if (_flyoutTimer) clearTimeout(_flyoutTimer);
  _flyoutTimer = null;
  flyout.value = null;
  if (flyoutTrigger && document.activeElement !== flyoutTrigger) {
    restoringFlyoutFocus = true;
    flyoutTrigger.focus();
  }
}
onBeforeUnmount(() => {
  if (_flyoutTimer) clearTimeout(_flyoutTimer);
});
defineExpose({
  isCollapsed,
  flyoutState: flyout,
  toggleCollapse,
  toggleGroup,
  isGroupOpen,
  isCurrentRoute,
  isGroupActive,
  onGroupMouseEnter,
  onGroupMouseLeave,
  onFlyoutMouseEnter,
  onFlyoutMouseLeave,
});
</script>
<template>
  <neu-nav
    ><div class="neu-nav-wrapper" :class="{ 'neu-nav-wrapper--collapsed': isCollapsed }"
      ><nav class="neu-nav" :aria-label="ariaLabel" :class="{ 'neu-nav--collapsed': isCollapsed }"
        ><div class="neu-nav__brand"
          ><div class="neu-nav__brand-icon"><slot name="brandIcon" /></div
          ><div class="neu-nav__brand-content"><slot name="brand" /></div></div
        ><div class="neu-nav__items"
          ><template v-for="item in items" :key="item.id"
            ><template v-if="item.children?.length"
              ><div
                class="neu-nav__group"
                :class="{ 'neu-nav__group--open': isGroupOpen(item.id) }"
                @mouseenter="onGroupMouseEnter(item, $event)"
                @mouseleave="onGroupMouseLeave()"
                @focusin="onGroupFocusIn(item, $event)"
                @focusout="onGroupMouseLeave()"
                ><button
                  class="neu-nav__item neu-nav__item--parent"
                  type="button"
                  neutooltipposition="right"
                  :aria-expanded="isGroupOpen(item.id)"
                  :aria-label="isCollapsed ? item.label : undefined"
                  :disabled="item.disabled"
                  v-neu-tooltip="{ text: isCollapsed ? item.label : '', position: 'right' }"
                  :class="{
                    'neu-nav__item--active': isGroupActive(item),
                    'neu-nav__item--disabled': item.disabled,
                  }"
                  @click="!isCollapsed && toggleGroup(item.id)"
                  ><IconOutlet
                    size="18px"
                    class="neu-nav__item-icon"
                    aria-hidden="true"
                    :icon="item.icon"
                    :fallbackPath="iconFallbackPath(item.icon)"
                    :fallbackText="iconFallbackText(item.icon)"
                    v-bind="{ '^size': '18px' }" /><span class="neu-nav__item-label">{{
                    item.label
                  }}</span
                  ><template v-if="item.badge"
                    ><span
                      :class="
                        'neu-nav__item-badge neu-nav__item-badge--' + (item.badgeTone ?? 'neutral')
                      "
                      >{{ item.badge }}</span
                    ></template
                  ><IconOutlet
                    size="14px"
                    class="neu-nav__group-chevron"
                    aria-hidden="true"
                    :icon="iconChevronRight"
                    :fallbackPath="iconFallbackPath(iconChevronRight)"
                    :fallbackText="iconFallbackText(iconChevronRight)"
                    v-bind="{ '^size': '14px' }" /></button
                ><template v-if="!isCollapsed && isGroupOpen(item.id)"
                  ><div class="neu-nav__submenu"
                    ><template v-for="child in item.children" :key="child.id"
                      ><template v-if="child.children?.length"
                        ><div
                          class="neu-nav__group neu-nav__group--nested"
                          :class="{ 'neu-nav__group--open': isGroupOpen(child.id) }"
                          ><button
                            class="neu-nav__item neu-nav__item--child neu-nav__item--parent"
                            type="button"
                            :aria-expanded="isGroupOpen(child.id)"
                            :disabled="child.disabled"
                            :class="{
                              'neu-nav__item--active': isGroupActive(child),
                              'neu-nav__item--disabled': child.disabled,
                            }"
                            @click="toggleGroup(child.id)"
                            ><IconOutlet
                              size="15px"
                              class="neu-nav__item-icon"
                              aria-hidden="true"
                              :icon="child.icon"
                              :fallbackPath="iconFallbackPath(child.icon)"
                              :fallbackText="iconFallbackText(child.icon)"
                              v-bind="{ '^size': '15px' }" /><span class="neu-nav__item-label">{{
                              child.label
                            }}</span
                            ><template v-if="child.badge"
                              ><span
                                :class="
                                  'neu-nav__item-badge neu-nav__item-badge--' +
                                  (child.badgeTone ?? 'neutral')
                                "
                                >{{ child.badge }}</span
                              ></template
                            ><IconOutlet
                              size="13px"
                              class="neu-nav__group-chevron"
                              aria-hidden="true"
                              :icon="iconChevronRight"
                              :fallbackPath="iconFallbackPath(iconChevronRight)"
                              :fallbackText="iconFallbackText(iconChevronRight)"
                              v-bind="{ '^size': '13px' }" /></button
                          ><template v-if="isGroupOpen(child.id)"
                            ><div class="neu-nav__submenu neu-nav__submenu--nested"
                              ><template v-for="grand in child.children" :key="grand.id"
                                ><template v-if="grand.href"
                                  ><a
                                    class="neu-nav__item neu-nav__item--grandchild"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    :aria-current="grand.active ? 'page' : undefined"
                                    :href="grand.disabled ? '' : safeUrl(grand.href!)"
                                    :aria-disabled="grand.disabled ? 'true' : undefined"
                                    :class="{
                                      'neu-nav__item--active': grand.active,
                                      'neu-nav__item--disabled': grand.disabled,
                                    }"
                                    ><IconOutlet
                                      size="14px"
                                      class="neu-nav__item-icon"
                                      aria-hidden="true"
                                      :icon="grand.icon"
                                      :fallbackPath="iconFallbackPath(grand.icon)"
                                      :fallbackText="iconFallbackText(grand.icon)"
                                      v-bind="{ '^size': '14px' }" /><span class="neu-nav__item-label">{{
                                      grand.label
                                    }}</span
                                    ><IconOutlet
                                      size="11px"
                                      class="neu-nav__external-icon"
                                      aria-hidden="true"
                                      :icon="iconExternalLink"
                                      :fallbackPath="iconFallbackPath(iconExternalLink)"
                                      :fallbackText="iconFallbackText(iconExternalLink)"
                                      v-bind="{ '^size': '11px' }" /></a></template
                                ><template v-else
                                  ><a
                                    class="neu-nav__item neu-nav__item--grandchild"
                                    :href="
                                      grand.disabled || !grand.route ? undefined : href(grand.route)
                                    "
                                    :aria-disabled="grand.disabled ? 'true' : undefined"
                                    :tabindex="grand.disabled || !grand.route ? -1 : undefined"
                                    :aria-current="grand.active ? 'page' : undefined"
                                    :class="{
                                      'neu-nav__item--disabled': grand.disabled,
                                      'neu-nav__item--active': grand.active,
                                    }"
                                    @click="
                                      if (!grand.disabled && grand.route) navigate($event, grand.route);
                                    "
                                    ><IconOutlet
                                      size="14px"
                                      class="neu-nav__item-icon"
                                      aria-hidden="true"
                                      :icon="grand.icon"
                                      :fallbackPath="iconFallbackPath(grand.icon)"
                                      :fallbackText="iconFallbackText(grand.icon)"
                                      v-bind="{ '^size': '14px' }"
                                    /><span class="neu-nav__item-label">{{ grand.label }}</span
                                    ><template v-if="grand.badge"
                                      ><span
                                        :class="
                                          'neu-nav__item-badge neu-nav__item-badge--' +
                                          (grand.badgeTone ?? 'neutral')
                                        "
                                        >{{ grand.badge }}</span
                                      ></template
                                    ></a
                                  ></template
                                ></template
                              ></div
                            ></template
                          ></div
                        ></template
                      ><template v-else-if="child.href"
                        ><a
                          class="neu-nav__item neu-nav__item--child"
                          target="_blank"
                          rel="noopener noreferrer"
                          :aria-current="child.active ? 'page' : undefined"
                          :href="child.disabled ? '' : safeUrl(child.href!)"
                          :aria-disabled="child.disabled ? 'true' : undefined"
                          :class="{
                            'neu-nav__item--active': child.active,
                            'neu-nav__item--disabled': child.disabled,
                          }"
                          ><IconOutlet
                            size="15px"
                            class="neu-nav__item-icon"
                            aria-hidden="true"
                            :icon="child.icon"
                            :fallbackPath="iconFallbackPath(child.icon)"
                            :fallbackText="iconFallbackText(child.icon)"
                            v-bind="{ '^size': '15px' }" /><span class="neu-nav__item-label">{{
                            child.label
                          }}</span
                          ><template v-if="child.badge"
                            ><span
                              :class="
                                'neu-nav__item-badge neu-nav__item-badge--' +
                                (child.badgeTone ?? 'neutral')
                              "
                              >{{ child.badge }}</span
                            ></template
                          ><IconOutlet
                            size="12px"
                            class="neu-nav__external-icon"
                            aria-hidden="true"
                            :icon="iconExternalLink"
                            :fallbackPath="iconFallbackPath(iconExternalLink)"
                            :fallbackText="iconFallbackText(iconExternalLink)"
                            v-bind="{ '^size': '12px' }" /></a></template
                      ><template v-else
                        ><a
                          class="neu-nav__item neu-nav__item--child"
                          :href="child.disabled || !child.route ? undefined : href(child.route)"
                          :aria-disabled="child.disabled ? 'true' : undefined"
                          :tabindex="child.disabled || !child.route ? -1 : undefined"
                          :aria-current="child.active ? 'page' : undefined"
                          :class="{
                            'neu-nav__item--disabled': child.disabled,
                            'neu-nav__item--active': child.active,
                          }"
                          @click="if (!child.disabled && child.route) navigate($event, child.route);"
                          ><IconOutlet
                            size="15px"
                            class="neu-nav__item-icon"
                            aria-hidden="true"
                            :icon="child.icon"
                            :fallbackPath="iconFallbackPath(child.icon)"
                            :fallbackText="iconFallbackText(child.icon)"
                            v-bind="{ '^size': '15px' }"
                          /><span class="neu-nav__item-label">{{ child.label }}</span
                          ><template v-if="child.badge"
                            ><span
                              :class="
                                'neu-nav__item-badge neu-nav__item-badge--' +
                                (child.badgeTone ?? 'neutral')
                              "
                              >{{ child.badge }}</span
                            ></template
                          ></a
                        ></template
                      ></template
                    ></div
                  ></template
                ></div
              ></template
            ><template v-else-if="item.href"
              ><a
                class="neu-nav__item"
                target="_blank"
                rel="noopener noreferrer"
                neutooltipposition="right"
                :aria-current="item.active ? 'page' : undefined"
                :href="item.disabled ? '' : safeUrl(item.href!)"
                :aria-label="isCollapsed ? item.label : undefined"
                :aria-disabled="item.disabled ? 'true' : undefined"
                v-neu-tooltip="{ text: isCollapsed ? item.label : '', position: 'right' }"
                :class="{
                  'neu-nav__item--active': item.active,
                  'neu-nav__item--disabled': item.disabled,
                }"
                ><IconOutlet
                  size="18px"
                  class="neu-nav__item-icon"
                  aria-hidden="true"
                  :icon="item.icon"
                  :fallbackPath="iconFallbackPath(item.icon)"
                  :fallbackText="iconFallbackText(item.icon)"
                  v-bind="{ '^size': '18px' }" /><span class="neu-nav__item-label">{{ item.label }}</span
                ><template v-if="item.badge"
                  ><span
                    :class="'neu-nav__item-badge neu-nav__item-badge--' + (item.badgeTone ?? 'neutral')"
                    >{{ item.badge }}</span
                  ></template
                ><IconOutlet
                  size="13px"
                  class="neu-nav__external-icon"
                  aria-hidden="true"
                  :icon="iconExternalLink"
                  :fallbackPath="iconFallbackPath(iconExternalLink)"
                  :fallbackText="iconFallbackText(iconExternalLink)"
                  v-bind="{ '^size': '13px' }" /></a></template
            ><template v-else
              ><a
                class="neu-nav__item"
                neutooltipposition="right"
                :href="item.disabled || !item.route ? undefined : href(item.route)"
                :aria-label="isCollapsed ? item.label : undefined"
                :aria-disabled="item.disabled ? 'true' : undefined"
                :tabindex="item.disabled || !item.route ? -1 : undefined"
                :aria-current="item.active ? 'page' : undefined"
                v-neu-tooltip="{ text: isCollapsed ? item.label : '', position: 'right' }"
                :class="{
                  'neu-nav__item--disabled': item.disabled,
                  'neu-nav__item--active': item.active,
                }"
                @click="if (!item.disabled && item.route) navigate($event, item.route);"
                ><IconOutlet
                  size="18px"
                  class="neu-nav__item-icon"
                  aria-hidden="true"
                  :icon="item.icon"
                  :fallbackPath="iconFallbackPath(item.icon)"
                  :fallbackText="iconFallbackText(item.icon)"
                  v-bind="{ '^size': '18px' }"
                /><span class="neu-nav__item-label">{{ item.label }}</span
                ><template v-if="item.badge"
                  ><span
                    :class="'neu-nav__item-badge neu-nav__item-badge--' + (item.badgeTone ?? 'neutral')"
                    >{{ item.badge }}</span
                  ></template
                ></a
              ></template
            ></template
          ></div
        ><div class="neu-nav__footer"><slot name="footer" /></div></nav
      ><template v-if="flyout"
        ><div
          class="neu-nav__flyout"
          role="navigation"
          :aria-label="ariaLabel + ' shortcuts'"
          :style="{
            top: flyout.top == null ? undefined : flyout.top + 'px',
            'max-height': 'calc(100dvh - ' + flyout.top + 'px - 8px)',
            left: flyout.left == null ? undefined : flyout.left + 'px',
            right: flyout.right == null ? undefined : flyout.right + 'px',
          }"
          @mouseenter="onFlyoutMouseEnter()"
          @mouseleave="onFlyoutMouseLeave()"
          @focusin="onFlyoutMouseEnter()"
          @focusout="onFlyoutMouseLeave()"
          @keydown.esc="closeFlyout()"
          ><div class="neu-nav__flyout-title">{{ flyout.item.label }}</div
          ><template v-for="child in flyout.item.children ?? []" :key="child.id"
            ><template v-if="child.children?.length"
              ><div class="neu-nav__flyout-group"
                ><span class="neu-nav__flyout-group-label">{{ child.label }}</span
                ><template v-for="grand in child.children" :key="grand.id"
                  ><template v-if="grand.href"
                    ><a
                      class="neu-nav__flyout-item"
                      target="_blank"
                      rel="noopener noreferrer"
                      :aria-current="grand.active ? 'page' : undefined"
                      :aria-disabled="grand.disabled ? 'true' : undefined"
                      :tabindex="grand.disabled ? -1 : undefined"
                      :href="grand.disabled ? undefined : safeUrl(grand.href!)"
                      :class="{
                        'neu-nav__flyout-item--active': grand.active,
                        'neu-nav__flyout-item--disabled': grand.disabled,
                      }"
                      @click="if (!grand.disabled) flyout = null;"
                      ><IconOutlet
                        size="13px"
                        aria-hidden="true"
                        :icon="grand.icon"
                        :fallbackPath="iconFallbackPath(grand.icon)"
                        :fallbackText="iconFallbackText(grand.icon)"
                        v-bind="{ '^size': '13px' }" /><span>{{ grand.label }}</span
                      ><IconOutlet
                        size="10px"
                        class="neu-nav__external-icon"
                        :icon="iconExternalLink"
                        :fallbackPath="iconFallbackPath(iconExternalLink)"
                        :fallbackText="iconFallbackText(iconExternalLink)"
                        v-bind="{ '^size': '10px' }" /></a></template
                  ><template v-else
                    ><a
                      class="neu-nav__flyout-item"
                      :href="grand.disabled || !grand.route ? undefined : href(grand.route)"
                      :aria-current="grand.active ? 'page' : undefined"
                      :aria-disabled="grand.disabled ? 'true' : undefined"
                      :tabindex="grand.disabled ? -1 : undefined"
                      :class="{
                        'neu-nav__flyout-item--active': grand.active,
                        'neu-nav__flyout-item--disabled': grand.disabled,
                      }"
                      @click="
                        if (!grand.disabled) flyout = null;
                        if (!grand.disabled && grand.route) navigate($event, grand.route);
                      "
                      ><IconOutlet
                        size="13px"
                        aria-hidden="true"
                        :icon="grand.icon"
                        :fallbackPath="iconFallbackPath(grand.icon)"
                        :fallbackText="iconFallbackText(grand.icon)"
                        v-bind="{ '^size': '13px' }"
                      /><span>{{ grand.label }}</span></a
                    ></template
                  ></template
                ></div
              ></template
            ><template v-else-if="child.href"
              ><a
                class="neu-nav__flyout-item"
                target="_blank"
                rel="noopener noreferrer"
                :aria-current="child.active ? 'page' : undefined"
                :aria-disabled="child.disabled ? 'true' : undefined"
                :tabindex="child.disabled ? -1 : undefined"
                :href="child.disabled ? undefined : safeUrl(child.href!)"
                :class="{
                  'neu-nav__flyout-item--active': child.active,
                  'neu-nav__flyout-item--disabled': child.disabled,
                }"
                @click="if (!child.disabled) flyout = null;"
                ><IconOutlet
                  size="13px"
                  aria-hidden="true"
                  :icon="child.icon"
                  :fallbackPath="iconFallbackPath(child.icon)"
                  :fallbackText="iconFallbackText(child.icon)"
                  v-bind="{ '^size': '13px' }" /><span>{{ child.label }}</span
                ><IconOutlet
                  size="10px"
                  class="neu-nav__external-icon"
                  :icon="iconExternalLink"
                  :fallbackPath="iconFallbackPath(iconExternalLink)"
                  :fallbackText="iconFallbackText(iconExternalLink)"
                  v-bind="{ '^size': '10px' }" /></a></template
            ><template v-else
              ><a
                class="neu-nav__flyout-item"
                :href="child.disabled || !child.route ? undefined : href(child.route)"
                :aria-current="child.active ? 'page' : undefined"
                :aria-disabled="child.disabled ? 'true' : undefined"
                :tabindex="child.disabled ? -1 : undefined"
                :class="{
                  'neu-nav__flyout-item--active': child.active,
                  'neu-nav__flyout-item--disabled': child.disabled,
                }"
                @click="
                  if (!child.disabled) flyout = null;
                  if (!child.disabled && child.route) navigate($event, child.route);
                "
                ><IconOutlet
                  size="13px"
                  aria-hidden="true"
                  :icon="child.icon"
                  :fallbackPath="iconFallbackPath(child.icon)"
                  :fallbackText="iconFallbackText(child.icon)"
                  v-bind="{ '^size': '13px' }"
                /><span>{{ child.label }}</span></a
              ></template
            ></template
          ></div
        ></template
      ><template v-if="collapsible"
        ><button
          class="neu-nav__toggle-tab"
          type="button"
          :aria-label="isCollapsed ? expandLabel : collapseLabel"
          :aria-expanded="!isCollapsed"
          @click="toggleCollapse()"
          ><IconOutlet
            size="12px"
            aria-hidden="true"
            :icon="isCollapsed ? iconChevronRight : iconChevronLeft"
            :fallbackPath="iconFallbackPath(isCollapsed ? iconChevronRight : iconChevronLeft)"
            :fallbackText="iconFallbackText(isCollapsed ? iconChevronRight : iconChevronLeft)"
            v-bind="{ '^size': '12px' }" /></button></template></div
  ></neu-nav>
</template>
<style lang="scss" src="./neu-nav.component.scss"></style>
