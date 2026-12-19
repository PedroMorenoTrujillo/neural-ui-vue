<script setup lang="ts">
import { shallowRef, inject, ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { useNeuId } from '../internal/id';
import { NEURAL_LOCALE } from '../foundation/locale';
import { useListDrag } from '../drag-drop/useListDrag';
import { diagnoseKanbanBoard, findKanbanCard, proposeKanbanCardMove } from './neu-kanban.engine';
import type {
  NeuKanbanAssignee,
  NeuKanbanCard,
  NeuKanbanCardMove,
  NeuKanbanColumn,
} from './neu-kanban.types';

type NeuKanbanMoveDirection = 'up' | 'down' | 'left' | 'right';

interface NeuKanbanKeyboardMove {
  readonly cardId: string;
  readonly cardTitle: string;
  readonly fromColumnId: string;
  readonly previousIndex: number;
  readonly toColumnId: string;
  readonly currentIndex: number;
}
interface NeuKanbanLocaleLabels {
  readonly instructions: string;
  readonly empty: string;
  readonly move: string;
  readonly cardPosition: (card: string, column: string, position: number, total: number) => string;
  readonly moveGroup: (card: string) => string;
  readonly moveDirection: (card: string, direction: NeuKanbanMoveDirection) => string;
  readonly moveCancelled: (card: string) => string;
  readonly moveRequested: (card: string, column: string, position: number) => string;
  readonly selected: (card: string, column: string, position: number) => string;
}

function resolveDocumentLocale(doc: Document, fallback: string): string {
  return doc.documentElement.lang.trim() || fallback;
}

function kanbanLabels(locale: string): NeuKanbanLocaleLabels {
  if (locale.toLowerCase().startsWith('es')) {
    return {
      instructions:
        'Para mover una tarjeta con el teclado, enfócala y pulsa Espacio o Intro. Usa las teclas de flecha, Inicio o Fin para elegir un destino; pulsa Espacio o Intro para confirmar, o Escape para cancelar. Los botones Mover ofrecen una alternativa mediante clic al arrastre.',
      empty: 'Suelta tarjetas aquí',
      move: 'Mover',
      cardPosition: (card, column, position, total) =>
        `${card}, ${column}, posición ${position} de ${total}`,
      moveGroup: (card) => `Mover ${card}`,
      moveDirection: (card, direction) => {
        if (direction === 'left') return `Mover ${card} a la columna visualmente izquierda`;
        if (direction === 'right') return `Mover ${card} a la columna visualmente derecha`;
        if (direction === 'up') return `Mover ${card} hacia arriba`;
        return `Mover ${card} hacia abajo`;
      },
      moveCancelled: (card) => `Movimiento cancelado para ${card}.`,
      moveRequested: (card, column, position) =>
        `Movimiento solicitado para ${card} a ${column}, posición ${position}.`,
      selected: (card, column, position) =>
        `${card} seleccionada. Destino ${column}, posición ${position}.`,
    };
  }

  return {
    instructions:
      'To move a card with the keyboard, focus it and press Space or Enter. Use arrow keys, Home, or End to choose a destination; press Space or Enter to confirm, or Escape to cancel. Move buttons provide a click alternative to dragging.',
    empty: 'Drop cards here',
    move: 'Move',
    cardPosition: (card, column, position, total) =>
      `${card}, ${column}, position ${position} of ${total}`,
    moveGroup: (card) => `Move ${card}`,
    moveDirection: (card, direction) => {
      if (direction === 'left') return `Move ${card} to the visually left column`;
      if (direction === 'right') return `Move ${card} to the visually right column`;
      if (direction === 'up') return `Move ${card} up`;
      return `Move ${card} down`;
    },
    moveCancelled: (card) => `Move cancelled for ${card}.`,
    moveRequested: (card, column, position) =>
      `Move requested for ${card} to ${column}, position ${position}.`,
    selected: (card, column, position) =>
      `${card} selected. Destination ${column}, position ${position}.`,
  };
}
const props = withDefaults(
  defineProps<{
    columns?: readonly NeuKanbanColumn[];
    columnWidth?: string;
    showCounts?: boolean;
    showWipLimit?: boolean;
    moveButtonLabel?: string;
  }>(),
  {
    columns: () => [],
    columnWidth: '320px',
    showCounts: true,
    showWipLimit: true,
    moveButtonLabel: 'Move',
  },
);
const dispatch = defineEmits<{ cardMove: [NeuKanbanCardMove] }>();
const host = ref<HTMLElement>();
const instructionsId = useNeuId('neu-kanban-instructions-');
const defaultLocale = inject(NEURAL_LOCALE, 'en-US');
const activeLocale = shallowRef(
  typeof document === 'undefined' ? defaultLocale : resolveDocumentLocale(document, defaultLocale),
);
const moveActions = [
  { direction: 'left', glyph: '←' },
  { direction: 'up', glyph: '↑' },
  { direction: 'down', glyph: '↓' },
  { direction: 'right', glyph: '→' },
] as const;
const boardDiagnostic = computed(() => diagnoseKanbanBoard(props.columns));
const keyboardMove = shallowRef<NeuKanbanKeyboardMove | null>(null);
const currentMenu = shallowRef<string | null>(null);
const liveMessage = shallowRef('');
const labels = computed(() => kanbanLabels(activeLocale.value));
const resolvedMoveButtonLabel = computed(() => {
  const configured = props.moveButtonLabel.trim();
  return configured && configured !== 'Move' ? configured : labels.value.move;
});
const pendingFocusCardId = shallowRef<string | null>(null);
let emittingMove = false;
let destroyed = false;
function assigneeInitials(assignee: NeuKanbanAssignee): string {
  if (assignee.initials) return assignee.initials;
  return assignee.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((chunk) => chunk[0]?.toUpperCase() ?? '')
    .join('');
}
function cardAriaLabel(card: NeuKanbanCard, column: NeuKanbanColumn, index: number): string {
  return labels.value.cardPosition(card.title, column.title, index + 1, column.cards.length);
}
function moveGroupLabel(cardTitle: string): string {
  return labels.value.moveGroup(cardTitle);
}
function moveDirectionLabel(cardTitle: string, direction: NeuKanbanMoveDirection): string {
  return labels.value.moveDirection(cardTitle, direction);
}
function isKeyboardMoving(cardId: string): boolean {
  return keyboardMove.value?.cardId === cardId;
}
function isMoveMenuOpen(cardId: string): boolean {
  return currentMenu.value === cardId;
}
function moveActionsId(cardId: string): string {
  return `${instructionsId}-actions-${encodeURIComponent(cardId)}`;
}
function openMoveMenu(cardId: string): void {
  if (boardDiagnostic.value || isCardDisabled(cardId)) return;
  currentMenu.value = cardId;
}
function toggleMoveMenu(cardId: string, event: MouseEvent): void {
  event.preventDefault();
  event.stopPropagation();
  if (boardDiagnostic.value || isCardDisabled(cardId)) return;
  currentMenu.value = currentMenu.value === cardId ? null : cardId;
}
function onMoveMenuKeydown(cardId: string, event: KeyboardEvent): void {
  if (event.key !== 'Escape' || !isMoveMenuOpen(cardId)) return;
  event.preventDefault();
  event.stopPropagation();
  currentMenu.value = null;
  queueMicrotask(() => focusMoveTrigger(cardId));
}
function onDocumentPointerDown(event: PointerEvent): void {
  const activeCardId = currentMenu.value;
  if (!activeCardId || !(event.target instanceof Element)) return;
  const controls = event.target.closest<HTMLElement>('.neu-kanban__move-controls');
  if (controls?.dataset['neuKanbanMoveCardId'] === activeCardId) return;
  currentMenu.value = null;
}
function canMove(cardId: string, direction: NeuKanbanMoveDirection): boolean {
  if (boardDiagnostic.value) return false;
  const position = findKanbanCard(props.columns, cardId);
  if (!position || position.column.cards[position.cardIndex].disabled) return false;
  if (direction === 'up') return position.cardIndex > 0;
  if (direction === 'down') return position.cardIndex < position.column.cards.length - 1;
  const adjacent = position.columnIndex + visualColumnDelta(direction);
  return adjacent >= 0 && adjacent < props.columns.length;
}
function moveByAction(cardId: string, direction: NeuKanbanMoveDirection): void {
  currentMenu.value = null;
  const move = directionalMove(cardId, direction);
  if (!move) return;
  proposeMove(cardId, move.fromColumnId, move.toColumnId, move.currentIndex);
}
function onCardKeydown(
  card: NeuKanbanCard,
  columnId: string,
  cardIndex: number,
  event: KeyboardEvent,
): void {
  if (boardDiagnostic.value || card.disabled) return;
  const active = keyboardMove.value;
  if (!active) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    event.stopPropagation();
    keyboardMove.value = {
      cardId: card.id,
      cardTitle: card.title,
      fromColumnId: columnId,
      previousIndex: cardIndex,
      toColumnId: columnId,
      currentIndex: cardIndex,
    };
    announceKeyboardTarget(keyboardMove.value!);
    return;
  }
  if (active.cardId !== card.id) return;

  if (event.key === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    keyboardMove.value = null;
    liveMessage.value = labels.value.moveCancelled(active.cardTitle);
    return;
  }
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    event.stopPropagation();
    keyboardMove.value = null;
    proposeMove(active.cardId, active.fromColumnId, active.toColumnId, active.currentIndex);
    return;
  }

  const next = keyboardDestination(active, event.key);
  if (!next) return;
  event.preventDefault();
  event.stopPropagation();
  keyboardMove.value = next;
  announceKeyboardTarget(next);
}
function keyboardDestination(move: NeuKanbanKeyboardMove, key: string): NeuKanbanKeyboardMove | null {
  const columns = props.columns;
  let columnIndex = columns.findIndex((column) => column.id === move.toColumnId);
  if (columnIndex < 0) return null;
  let currentIndex = move.currentIndex;
  if (key === 'ArrowLeft' || key === 'ArrowRight')
    columnIndex = Math.max(
      0,
      Math.min(
        columns.length - 1,
        columnIndex + visualColumnDelta(key === 'ArrowLeft' ? 'left' : 'right'),
      ),
    );
  else if (key === 'ArrowUp') currentIndex -= 1;
  else if (key === 'ArrowDown') currentIndex += 1;
  else if (key !== 'Home' && key !== 'End') return null;

  const target = columns[columnIndex];
  const maxIndex =
    target.id === move.fromColumnId ? Math.max(0, target.cards.length - 1) : target.cards.length;
  if (key === 'Home') currentIndex = 0;
  else if (key === 'End') currentIndex = maxIndex;
  else currentIndex = Math.max(0, Math.min(currentIndex, maxIndex));
  return { ...move, toColumnId: target.id, currentIndex };
}
function directionalMove(
  cardId: string,
  direction: NeuKanbanMoveDirection,
): Omit<NeuKanbanKeyboardMove, 'cardId' | 'cardTitle'> | null {
  const position = findKanbanCard(props.columns, cardId);
  if (!position || !canMove(cardId, direction)) return null;
  if (direction === 'up' || direction === 'down') {
    return {
      fromColumnId: position.column.id,
      previousIndex: position.cardIndex,
      toColumnId: position.column.id,
      currentIndex: position.cardIndex + (direction === 'up' ? -1 : 1),
    };
  }
  const targetColumn = props.columns[position.columnIndex + visualColumnDelta(direction)];
  return {
    fromColumnId: position.column.id,
    previousIndex: position.cardIndex,
    toColumnId: targetColumn.id,
    currentIndex: Math.min(position.cardIndex, targetColumn.cards.length),
  };
}
function proposeMove(cardId: string, fromColumnId: string, toColumnId: string, toIndex: number): void {
  if (destroyed || emittingMove || boardDiagnostic.value) return;
  const applied = props.columns;
  const proposal = proposeKanbanCardMove(applied, cardId, fromColumnId, toColumnId, toIndex);
  if (!proposal) return;
  const movedCard = findKanbanCard(applied, cardId)?.column.cards[proposal.fromIndex];
  const targetColumn = applied.find((column) => column.id === toColumnId);
  if (!movedCard || !targetColumn) return;
  pendingFocusCardId.value = cardId;
  liveMessage.value = labels.value.moveRequested(movedCard.title, targetColumn.title, toIndex + 1);

  emittingMove = true;
  try {
    dispatch('cardMove', proposal);
  } finally {
    emittingMove = false;
  }
}
function announceKeyboardTarget(move: NeuKanbanKeyboardMove): void {
  const column = props.columns.find((candidate) => candidate.id === move.toColumnId);
  if (!column) return;
  liveMessage.value = labels.value.selected(move.cardTitle, column.title, move.currentIndex + 1);
}
function focusCard(cardId: string): void {
  const card = Array.from(host.value!.querySelectorAll<HTMLElement>('[data-neu-kanban-card-id]')).find(
    (element) => element.dataset['neuKanbanCardId'] === cardId,
  );
  card?.focus({ preventScroll: true });
}
function focusMoveTrigger(cardId: string): void {
  if (destroyed) return;
  const trigger = Array.from(
    host.value!.querySelectorAll<HTMLElement>('[data-neu-kanban-move-trigger-card-id]'),
  ).find((element) => element.dataset['neuKanbanMoveTriggerCardId'] === cardId);
  trigger?.focus({ preventScroll: true });
}
function isCardDisabled(cardId: string): boolean {
  const position = findKanbanCard(props.columns, cardId);
  return !position || position.column.cards[position.cardIndex].disabled === true;
}
function visualColumnDelta(direction: 'left' | 'right'): number {
  const rtl = host.value?.ownerDocument.defaultView?.getComputedStyle(host.value).direction === 'rtl';
  return direction === 'left' ? (rtl ? 1 : -1) : rtl ? -1 : 1;
}
const handleStyle =
  'touch-action:none;-webkit-user-drag:none;-webkit-tap-highlight-color:transparent;user-select:none';
const { dragAttrs } = useListDrag<string>(
  [],
  'kanban',
  () => !boardDiagnostic.value,
  (event, to) => {
    const { cardId, columnId } = event.data as { cardId: string; columnId: string };
    if (event.currentIndex !== undefined) proposeMove(cardId, columnId, to, event.currentIndex);
  },
  false,
  { group: '.neu-kanban', list: '.neu-kanban__list', handle: '.neu-kanban__card' },
);
watch(
  pendingFocusCardId,
  (id) => {
    if (id) {
      pendingFocusCardId.value = null;
      focusCard(id);
    }
  },
  { flush: 'post' },
);
let observer: MutationObserver | undefined;
onMounted(() => {
  document.addEventListener('pointerdown', onDocumentPointerDown);
  observer = new MutationObserver(() => {
    activeLocale.value = resolveDocumentLocale(document, defaultLocale);
  });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
});
onBeforeUnmount(() => {
  destroyed = true;
  document.removeEventListener('pointerdown', onDocumentPointerDown);
  observer?.disconnect();
});
</script>
<template>
  <neu-kanban :style="{ '--neu-kanban-column-width': columnWidth }" ref="host"
    ><template v-if="boardDiagnostic"
      ><p class="neu-kanban__diagnostic" role="alert"
        >{{ ' Invalid Kanban board: ' }}{{ boardDiagnostic.code }}{{ ' (' }}{{ boardDiagnostic.id
        }}{{ ') ' }}</p
      ></template
    ><template v-else
      ><div class="neu-kanban" cdkdroplistgroup="" :aria-describedby="instructionsId"
        ><p class="neu-kanban__sr-only" :id="instructionsId"
          >{{ ' ' }}{{ labels.instructions }}{{ ' ' }}</p
        ><p class="neu-kanban__sr-only" aria-live="polite" aria-atomic="true"
          >{{ ' ' }}{{ liveMessage }}{{ ' ' }}</p
        ><template v-for="column in columns" :key="column.id"
          ><section class="neu-kanban__column" :aria-label="column.title"
            ><header class="neu-kanban__column-header"
              ><div class="neu-kanban__column-title"
                ><span
                  class="neu-kanban__column-accent"
                  aria-hidden="true"
                  :style="{ background: column.color || 'var(--neu-primary)' }"
                /><h3 class="neu-kanban__column-name">{{ column.title }}</h3></div
              ><div class="neu-kanban__column-meta"
                ><template v-if="showCounts"
                  ><span class="neu-kanban__count">{{ column.cards.length }}</span></template
                ><template v-if="showWipLimit && column.wipLimit"
                  ><span
                    class="neu-kanban__wip"
                    :class="{ 'neu-kanban__wip--alert': column.cards.length > column.wipLimit }"
                    >{{ ' ' }}{{ column.cards.length }}{{ '/' }}{{ column.wipLimit }}{{ ' ' }}</span
                  ></template
                ></div
              ></header
            ><div class="neu-kanban__list cdk-drop-list" cdkdroplist="" :id="column.id"
              ><template v-if="column.cards.length === 0"
                ><p class="neu-kanban__empty">{{ labels.empty }}</p></template
              ><template v-for="(card, cardIndex) in column.cards" :key="card.id"
                ><div
                  class="neu-kanban__card-shell"
                  cdkdrag=""
                  v-bind="dragAttrs({ cardId: card.id, columnId: column.id }, !!card.disabled, '')"
                  ><article
                    class="neu-kanban__card cdk-drag-handle"
                    cdkdraghandle=""
                    role="button"
                    tabindex="0"
                    aria-keyshortcuts="Enter Space ArrowUp ArrowDown ArrowLeft ArrowRight Home End Escape"
                    :aria-label="cardAriaLabel(card, column, cardIndex)"
                    :aria-disabled="card.disabled ? 'true' : undefined"
                    :aria-describedby="instructionsId"
                    :aria-pressed="isKeyboardMoving(card.id) ? 'true' : 'false'"
                    :aria-expanded="isMoveMenuOpen(card.id)"
                    :aria-controls="moveActionsId(card.id)"
                    :data-neu-kanban-card-id="card.id"
                    @click="openMoveMenu(card.id)"
                    @keydown="onCardKeydown(card, column.id, cardIndex, $event)"
                    v-bind="card.disabled ? {} : { style: handleStyle }"
                    ><div class="neu-kanban__card-header"
                      ><div
                        ><h4 class="neu-kanban__title">{{ card.title }}</h4></div
                      ><template v-if="card.priority"
                        ><span
                          class="neu-kanban__priority"
                          :class="'neu-kanban__priority neu-kanban__priority--' + card.priority"
                          >{{ ' ' }}{{ card.priority }}{{ ' ' }}</span
                        ></template
                      ></div
                    ><template v-if="card.description"
                      ><p class="neu-kanban__description">{{ card.description }}</p></template
                    ><template v-if="card.tags?.length"
                      ><div class="neu-kanban__tags"
                        ><template v-for="tag in card.tags" :key="tag"
                          ><span class="neu-kanban__tag">{{ tag }}</span></template
                        ></div
                      ></template
                    ><template v-if="card.assignee || card.meta || card.dueDate"
                      ><div class="neu-kanban__footer"
                        ><div class="neu-kanban__assignee"
                          ><template v-if="card.assignee"
                            ><span class="neu-kanban__avatar" :aria-label="card.assignee.name"
                              ><template v-if="card.assignee.avatar"
                                ><img :src="card.assignee.avatar" :alt="card.assignee.name" /></template
                              ><template v-else
                                >{{ ' ' }}{{ assigneeInitials(card.assignee) }}{{ ' ' }}</template
                              ></span
                            ><span class="neu-kanban__assignee-name">{{
                              card.assignee.name
                            }}</span></template
                          ></div
                        ><template v-if="card.meta || card.dueDate"
                          ><span class="neu-kanban__meta-value">{{
                            card.meta || card.dueDate
                          }}</span></template
                        ></div
                      ></template
                    ></article
                  ><div
                    class="neu-kanban__move-controls"
                    :data-neu-kanban-move-card-id="card.id"
                    @keydown="onMoveMenuKeydown(card.id, $event)"
                    ><button
                      type="button"
                      class="neu-kanban__move-trigger"
                      aria-busy="false"
                      :disabled="card.disabled === true"
                      :aria-expanded="isMoveMenuOpen(card.id)"
                      :aria-controls="moveActionsId(card.id)"
                      :aria-label="resolvedMoveButtonLabel + ': ' + card.title"
                      :aria-disabled="card.disabled === true"
                      :data-neu-kanban-move-trigger-card-id="card.id"
                      @click="toggleMoveMenu(card.id, $event)"
                      ><svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.8"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true"
                      >
                        <path d="m8 4-4 4 4 4M4 8h12m0 4 4 4-4 4M20 16H8" /></svg
                      ><span>{{ resolvedMoveButtonLabel }}</span></button
                    ><template v-if="isMoveMenuOpen(card.id)"
                      ><div
                        class="neu-kanban__move-actions"
                        role="group"
                        :id="moveActionsId(card.id)"
                        :aria-label="moveGroupLabel(card.title)"
                        ><template v-for="action in moveActions" :key="action.direction"
                          ><button
                            type="button"
                            aria-busy="false"
                            :disabled="!canMove(card.id, action.direction)"
                            :aria-disabled="!canMove(card.id, action.direction)"
                            :aria-label="moveDirectionLabel(card.title, action.direction)"
                            @click="moveByAction(card.id, action.direction)"
                            >{{ action.glyph }}</button
                          ></template
                        ></div
                      ></template
                    ></div
                  ></div
                ></template
              ></div
            ></section
          ></template
        ></div
      ></template
    ></neu-kanban
  >
</template>
<style lang="scss" src="./neu-kanban.component.scss"></style>
