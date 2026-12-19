<script setup lang="ts">
import ConnectedPanel from '../internal/ConnectedPanel.vue';
import { shallowRef, ref, watch, onBeforeUnmount, inject, onMounted } from 'vue';
import { useNeuNotifications, type NeuNotificationTone } from './service';
import { NEURAL_LOCALE } from '../foundation/locale';
import { useNeuId } from '../internal/id';
import IconOutlet from '../internal/IconOutlet.vue';
import {
  neuStructuralIconPath as iconFallbackPath,
  neuSemanticIconText as iconFallbackText,
} from '../internal/neu-icon-fallbacks';
import type { NeuIconKey } from '../foundation/icons';
import { neuIconBell as iconBell } from '../internal/neu-semantic-icons';
import { neuIconCircleCheck as iconCircleCheck } from '../internal/neu-semantic-icons';
import { neuIconCircleX as iconCircleX } from '../internal/neu-semantic-icons';
import { neuIconInfo as iconInfo } from '../internal/neu-semantic-icons';
import { neuIconWarning as iconWarning } from '../internal/neu-semantic-icons';
import { neuIconX as iconX } from '../internal/neu-semantic-icons';
const DEFAULT_ICONS: Record<NeuNotificationTone, NeuIconKey> = {
  neutral: iconInfo,
  info: iconInfo,
  success: iconCircleCheck,
  warning: iconWarning,
  danger: iconCircleX,
};

const locale = inject(NEURAL_LOCALE, 'en');
const _svc = useNeuNotifications();
const { notifications, unreadCount } = _svc;
const bellRef = ref<HTMLButtonElement>(),
  panelRef = ref<HTMLElement>();
const paneId = useNeuId('cdk-overlay-');
const _panelId = useNeuId('neu-nc-panel-');
let disposed = false;
function text(en: string, es: string): string {
  return locale.toLowerCase().startsWith('es') ? es : en;
}
let pendingMarkReadTimer: ReturnType<typeof setTimeout> | null = null;
const _isOpen = shallowRef(false);
const _viewportMargin = 16;
function _toggle(): void {
  if (_isOpen.value) {
    _close();
  } else {
    _isOpen.value = true;
    scheduleMarkAllRead();
  }
}
function _close(restoreFocus = true): void {
  if (!_isOpen.value) return;
  _isOpen.value = false;
  cancelPendingMarkRead();
  if (!restoreFocus) return;
  queueMicrotask(() => {
    const bell = bellRef.value;
    if (!disposed && bell?.isConnected) {
      bell.focus({ preventScroll: true });
    }
  });
}
function _onOverlayAttach(): void {
  queueMicrotask(() => {
    const panel = panelRef.value;
    if (_isOpen.value && !disposed && panel?.isConnected) {
      const firstAction = panel.querySelector<HTMLElement>('button:not([disabled])');
      (firstAction ?? panel).focus({ preventScroll: true });
    }
  });
}
function _onOverlayDetach(): void {
  if (_isOpen.value) _close();
}
function _onOverlayKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || !_isOpen.value) return;
  event.preventDefault();
  event.stopPropagation();
  _close();
}
function scheduleMarkAllRead(): void {
  cancelPendingMarkRead();
  pendingMarkReadTimer = setTimeout(() => {
    pendingMarkReadTimer = null;
    if (!disposed) _svc.markAllRead();
  }, 500);
}
function cancelPendingMarkRead(): void {
  if (pendingMarkReadTimer === null) return;
  clearTimeout(pendingMarkReadTimer);
  pendingMarkReadTimer = null;
}
function _relativeTime(date: Date): string {
  const diff = new Date().getTime() - date.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return text('Now', 'Ahora');
  if (mins < 60) return text(`${mins} min ago`, `Hace ${mins} min`);
  const hours = Math.floor(mins / 60);
  if (hours < 24) return text(`${hours}h ago`, `Hace ${hours}h`);
  return text(`${Math.floor(hours / 24)}d ago`, `Hace ${Math.floor(hours / 24)}d`);
}
function defaultIcon(tone: NeuNotificationTone): NeuIconKey {
  return DEFAULT_ICONS[tone];
}
onBeforeUnmount(() => {
  disposed = true;
  cancelPendingMarkRead();
});
</script>
<template>
  <neu-notification-center
    class="neu-nc"
    :aria-label="text('Notification center', 'Centro de notificaciones')"
    ><button
      ref="bellRef"
      cdkoverlayorigin=""
      type="button"
      class="neu-nc__bell"
      :aria-expanded="_isOpen"
      :aria-controls="_panelId"
      :aria-label="
        text('Notifications. ', 'Notificaciones. ') + unreadCount + text(' unread', ' sin leer')
      "
      @click="_toggle()"
      ><IconOutlet
        class="neu-nc__bell-icon"
        size="1.2rem"
        aria-hidden="true"
        :icon="iconBell"
        :fallbackPath="iconFallbackPath(iconBell)"
        :fallbackText="iconFallbackText(iconBell)"
        v-bind="{ '^size': '1.2rem' }"
      /><template v-if="unreadCount > 0"
        ><span class="neu-nc__badge" aria-hidden="true">{{
          unreadCount > 99 ? '99+' : unreadCount
        }}</span></template
      ></button
    ></neu-notification-center
  >
  <ConnectedPanel
    :pane-id="paneId"
    v-if="_isOpen"
    :origin="bellRef!"
    :margin="_viewportMargin"
    @outside="_close()"
    @attached="_onOverlayAttach"
    @keydown="_onOverlayKeydown"
    ><div
      ref="panelRef"
      class="neu-nc__panel"
      role="dialog"
      aria-modal="false"
      tabindex="-1"
      :id="_panelId"
      :aria-label="text('Notifications', 'Notificaciones')"
      ><div class="neu-nc__panel-header"
        ><span class="neu-nc__panel-title">{{ text('Notifications', 'Notificaciones') }}</span
        ><div class="neu-nc__panel-actions"
          ><template v-if="unreadCount > 0"
            ><button type="button" class="neu-nc__action-btn" @click="_svc.markAllRead()"
              >{{ ' ' }}{{ text('Read all', 'Leer todo') }}{{ ' ' }}</button
            ></template
          ><template v-if="notifications.length > 0"
            ><button type="button" class="neu-nc__action-btn" @click="_svc.clearAll()"
              >{{ ' ' }}{{ text('Clear', 'Limpiar') }}{{ ' ' }}</button
            ></template
          ></div
        ></div
      ><div class="neu-nc__list" :role="notifications.length ? 'list' : undefined"
        ><template v-if="!notifications.length"
          ><div class="neu-nc__empty" role="status">{{
            text('No notifications', 'No hay notificaciones')
          }}</div></template
        ><template v-for="(n, $index) in notifications" :key="n.id"
          ><div
            class="neu-nc__item"
            role="listitem"
            :class="['neu-nc__item--' + n.tone, { 'neu-nc__item--unread': !n.read }]"
            ><span class="neu-nc__item-icon" aria-hidden="true"
              ><IconOutlet
                size="1rem"
                :icon="n.icon ?? defaultIcon(n.tone)"
                :fallbackPath="iconFallbackPath(n.icon ?? defaultIcon(n.tone))"
                :fallbackText="iconFallbackText(n.icon ?? defaultIcon(n.tone))"
                v-bind="{ '^size': '1rem' }" /></span
            ><div class="neu-nc__item-body"
              ><template v-if="n.title"
                ><p class="neu-nc__item-title">{{ n.title }}</p></template
              ><p class="neu-nc__item-msg">{{ n.message }}</p
              ><time class="neu-nc__item-time" :datetime="n.timestamp.toISOString()"
                >{{ ' ' }}{{ _relativeTime(n.timestamp) }}{{ ' ' }}</time
              ></div
            ><button
              type="button"
              class="neu-nc__item-close"
              :aria-label="
                text('Dismiss notification: ', 'Cerrar notificación: ') + (n.title ?? n.message)
              "
              @click="_svc.remove(n.id)"
              ><IconOutlet
                size="1rem"
                aria-hidden="true"
                :icon="iconX"
                :fallbackPath="iconFallbackPath(iconX)"
                :fallbackText="iconFallbackText(iconX)"
                v-bind="{ '^size': '1rem' }" /></button></div></template></div></div
  ></ConnectedPanel>
</template>
<style lang="scss" src="./neu-notification-center.component.scss"></style>
