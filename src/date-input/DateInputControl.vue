<script setup lang="ts" generic="V = NeuDateValue<NeuDateMode>">
import type { CalendarCell, DrumSlot, CalendarWeek } from './types';
import { ref, shallowRef, computed, watch, getCurrentInstance, inject, onBeforeUnmount } from 'vue';
import { vLiveValue } from '../internal/native-state';
import { useNeuId, nextNeuId } from '../internal/id';
import { NEURAL_LOCALE } from '../foundation/locale';
import { useInitialTime } from '../foundation/temporal';
import Surface from './Surface.vue';
import type { NeuDateViewChangeEvent, NeuDatePreset } from './types';
import {
  civilDate,
  emptyDateValue,
  isCivilDate,
  isLocalDateTime,
  isLocalTime,
  localDateTime,
  localTime,
  type CivilDate,
  type CivilDateRange,
  type CivilMonth,
  type CivilYear,
  type LocalDateTime,
  type LocalTime,
  type NeuDateMode,
  type NeuDatePresentation,
  type NeuDateValue,
} from './neu-date-value';
import {
  compareCivilMonth,
  compareCivilYear,
  isCivilMonth,
  isCivilYear,
  isoWeekNumber,
  shiftCivilMonth,
  validCivilYear,
} from './neu-date-period';
import { createCivilTextParser } from './neu-civil-date-text';

const CIVIL_DATE_FORMATS: Record<string, Intl.DateTimeFormatOptions> = {
  short: { day: '2-digit', month: '2-digit', year: 'numeric' },
  medium: { day: '2-digit', month: 'short', year: 'numeric' },
  long: { day: 'numeric', month: 'long', year: 'numeric' },
  full: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
  numeric: { day: 'numeric', month: 'numeric', year: '2-digit' },
};
const EXAMPLE_DATE = civilDate('2026-11-24');

type ParseState = 'valid' | 'incomplete' | 'invalid';
type NeuDateAnyValue = NeuDateValue<NeuDateMode>;
const props = withDefaults(
  defineProps<{
    mode?: NeuDateMode;
    presentation?: NeuDatePresentation;
    showWeekNumbers?: boolean;
    label?: string;
    hint?: string;
    errorMessage?: string;
    size?: 'sm' | 'md' | 'lg';
    name?: string;
    inputId?: string;
    ariaLabel?: string;
    ariaDescribedBy?: string;
    min?: NonNullable<V> | undefined;
    max?: NonNullable<V> | undefined;
    step?: number;
    locale?: string | null;
    disabledDates?: readonly CivilDate[] | ((date: CivilDate) => boolean);
    showMonthYearPicker?: boolean;
    yearRange?: number;
    placeholder?: string;
    dateFormat?: 'short' | 'medium' | 'long' | 'full' | 'numeric';
    floatingLabel?: boolean;
    presets?: readonly NeuDatePreset[];
    firstDayOfWeek?: number;
    disabled?: boolean;
    readonly?: boolean;
    hidden?: boolean;
    invalid?: boolean;
    pending?: boolean;
    touched?: boolean;
    dirty?: boolean;
    required?: boolean;
    errors?: readonly unknown[];
  }>(),
  {
    mode: 'date',
    presentation: 'overlay',
    showWeekNumbers: false,
    label: '',
    hint: '',
    errorMessage: '',
    size: 'md',
    name: '',
    inputId: '',
    ariaLabel: '',
    ariaDescribedBy: '',
    min: undefined,
    max: undefined,
    step: 1,
    locale: null,
    disabledDates: () => [],
    showMonthYearPicker: false,
    yearRange: 12,
    placeholder: '',
    dateFormat: 'short',
    floatingLabel: false,
    presets: () => [],
    firstDayOfWeek: 1,
    disabled: false,
    readonly: false,
    hidden: false,
    invalid: false,
    pending: false,
    touched: false,
    dirty: false,
    required: false,
    errors: () => [],
  },
);
const dispatch = defineEmits<{
  touch: [];
  opened: [];
  closed: [];
  cleared: [];
  viewChange: [NeuDateViewChangeEvent];
}>();
const host = ref<HTMLElement>(),
  textInput = ref<HTMLInputElement>(),
  origin = ref<HTMLElement>();
const initialToday = useInitialTime().today();
const generatedId = useNeuId('neu-date-input-');
const defaultLocale = inject(NEURAL_LOCALE, 'en-US');
const app = getCurrentInstance()!.appContext.app;
const paneId = computed(() => nextNeuId(app, 'cdk-overlay-'));
const model = defineModel<V | null>('value', { default: null });
const applied = shallowRef<V | null>(model.value);
watch(model, (v) => (applied.value = v), { flush: 'sync' });
function setValue(v: V) {
  applied.value = v;
  model.value = v;
}
const todayCivil = civilDate(
  `${initialToday.getFullYear().toString().padStart(4, '0')}-${String(initialToday.getMonth() + 1).padStart(2, '0')}-${String(initialToday.getDate()).padStart(2, '0')}`,
);
const isOpen = ref(false);
const anchor = initialViewAnchor();
const calendarYear = ref(anchor.year),
  calendarMonth = ref(anchor.monthIndex);
const focusedMonth = shallowRef(initialToday.getMonth() + 1);
const focusedYear = shallowRef(initialToday.getFullYear());
const activeDate = shallowRef<CivilDate>(todayCivil);
const hoverDate = shallowRef<CivilDate | null>(null);
const draftState = shallowRef<ParseState>('valid');
const localDraft = shallowRef<{ readonly raw: string; readonly base: string } | null>(null);
let panelAttached = false;
let focusVisitActive = false;
let returnFocusElement: HTMLElement | null = null;
let destroyed = false;
const controlId = computed(() => props.inputId || generatedId);
const panelId = computed(() => `${controlId.value}-panel`);
const errorId = computed(() => `${controlId.value}-error`);
const hintId = computed(() => `${controlId.value}-hint`);
const resolvedLocale = computed(() => props.locale?.trim() || defaultLocale || 'en-US');
const civilFormatter = computed(
  () =>
    new Intl.DateTimeFormat(resolvedLocale.value, {
      ...CIVIL_DATE_FORMATS[props.dateFormat],
      calendar: ['date', 'datetime'].includes(props.mode) ? 'gregory' : undefined,
      timeZone: 'UTC',
    }),
);
const civilText = computed(() => createCivilTextParser(civilFormatter.value));
const hasError = computed(
  () => props.invalid || props.errors.length > 0 || draftState.value === 'invalid',
);
const resolvedDescribedBy = computed(() =>
  [
    props.ariaDescribedBy,
    hasError.value && props.errorMessage ? errorId.value : '',
    !hasError.value && props.hint ? hintId.value : '',
  ]
    .filter(Boolean)
    .join(' '),
);
const textReadonly = computed(
  () => props.readonly || ['multiple', 'range', 'month', 'year'].includes(props.mode),
);
const valueSignature = computed(() => JSON.stringify(applied.value));
const hasValue = computed(() => !isEmptyValue() || displayText.value.length > 0);
const displayText = computed(() => {
  const draft = localDraft.value;
  return draft && draft.base === valueSignature.value ? draft.raw : formatValue();
});
const placeholderText = computed(() => {
  if (props.placeholder) return props.placeholder;
  if (props.mode === 'time') return texts.value.timePlaceholder;
  if (props.mode === 'datetime') return `${formatCivil(EXAMPLE_DATE)}, 09:30`;
  if (props.mode === 'range') return texts.value.rangePlaceholder;
  if (props.mode === 'multiple') return texts.value.multiplePlaceholder;
  if (props.mode === 'month') return texts.value.chooseMonth;
  if (props.mode === 'year') return texts.value.chooseYear;
  return formatCivil(EXAMPLE_DATE);
});
const texts = computed(() => {
  const spanish = resolvedLocale.value.toLowerCase().startsWith('es');
  return spanish
    ? {
        chooseDate: 'Seleccionar fecha',
        chooseTime: 'Seleccionar hora',
        prevMonth: 'Mes anterior',
        nextMonth: 'Mes siguiente',
        clear: 'Limpiar',
        today: 'Hoy',
        prevHour: 'Hora anterior',
        nextHour: 'Hora siguiente',
        prevMinute: 'Minuto anterior',
        nextMinute: 'Minuto siguiente',
        chooseMonth: 'Seleccionar mes',
        chooseYear: 'Seleccionar año',
        prevYearPage: 'Años anteriores',
        nextYearPage: 'Años siguientes',
        timePlaceholder: 'hh:mm',
        rangePlaceholder: 'Seleccionar rango',
        multiplePlaceholder: 'Seleccionar fechas',
        rangeStart: 'Inicio',
        rangeEnd: 'Fin',
      }
    : {
        chooseDate: 'Choose date',
        chooseTime: 'Choose time',
        prevMonth: 'Previous month',
        nextMonth: 'Next month',
        clear: 'Clear',
        today: 'Today',
        prevHour: 'Previous hour',
        nextHour: 'Next hour',
        prevMinute: 'Previous minute',
        nextMinute: 'Next minute',
        chooseMonth: 'Choose month',
        chooseYear: 'Choose year',
        prevYearPage: 'Previous years',
        nextYearPage: 'Next years',
        timePlaceholder: 'hh:mm',
        rangePlaceholder: 'Select date range',
        multiplePlaceholder: 'Select dates',
        rangeStart: 'Start',
        rangeEnd: 'End',
      };
});
const monthLabel = computed(() =>
  capitalize(
    new Intl.DateTimeFormat(resolvedLocale.value, {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(calendarYear.value, calendarMonth.value, 1))),
  ),
);
const monthOptions = computed(() =>
  Array.from({ length: 12 }, (_, value) => ({
    value,
    label: capitalize(
      new Intl.DateTimeFormat(resolvedLocale.value, {
        month: 'long',
        timeZone: 'UTC',
      }).format(new Date(Date.UTC(2024, value, 1))),
    ),
  })),
);
const monthRows = computed(() =>
  Array.from({ length: 4 }, (_, row) => monthOptions.value.slice(row * 3, row * 3 + 3)),
);
const yearOptions = computed(() => {
  const span = Math.max(1, Math.trunc(props.yearRange));
  return Array.from({ length: span * 2 + 1 }, (_, index) => calendarYear.value - span + index);
});
const yearPage = computed(() => {
  const start = Math.floor((calendarYear.value - 1) / 12) * 12 + 1;
  return Array.from({ length: Math.min(12, 10000 - start) }, (_, index) => start + index);
});
const yearRows = computed(() =>
  Array.from({ length: Math.ceil(yearPage.value.length / 4) }, (_, row) =>
    yearPage.value.slice(row * 4, row * 4 + 4),
  ),
);
const yearPageLabel = computed(() => {
  const page = yearPage.value;
  return `${page[0]}–${page.at(-1)}`;
});
const weekdays = computed(() => {
  const formatter = new Intl.DateTimeFormat(resolvedLocale.value, {
    weekday: 'narrow',
    timeZone: 'UTC',
  });
  return Array.from({ length: 7 }, (_, index) =>
    formatter.format(new Date(Date.UTC(2024, 0, 7 + normalizedFirstDay() + index))).toUpperCase(),
  );
});
const allDays = computed(() => buildCalendarDays());
const weeks = computed<readonly CalendarWeek[]>(() => {
  const cells = allDays.value;
  const thursdayIndex = (4 - normalizedFirstDay() + 7) % 7;
  return Array.from({ length: 6 }, (_, row) => {
    const start = row * 7;
    return {
      number: props.showWeekNumbers ? isoWeekNumber(cells[start + thursdayIndex].civil) : 0,
      cells: cells.slice(start, start + 7),
    };
  });
});
const timeValue = computed(() => readCurrentTime() ?? localTime('00:00'));
const hourSlots = computed(() => drumSlots(Number(timeValue.value.slice(0, 2)), 24));
const minuteSlots = computed(() => drumSlots(Number(timeValue.value.slice(3, 5)), 60));
const rangeAnnouncement = computed(() => {
  const range = readRange();
  const start = range.start ? `${texts.value.rangeStart}: ${formatCivil(range.start)}` : '';
  const end = range.end ? `${texts.value.rangeEnd}: ${formatCivil(range.end)}` : '';
  return [start, end].filter(Boolean).join('. ');
});
function beginEditing(): void {
  if (props.disabled) return;
  focusVisitActive = true;
}
function focus(options?: FocusOptions): void {
  textInput.value!.focus(options);
}
function onTextInput(event: Event): void {
  if (destroyed || props.disabled || props.readonly || textReadonly.value) return;
  const raw = (event.target as HTMLInputElement).value;
  const base = valueSignature.value;
  if (raw.trim() === '') {
    const changed = commitEmpty();
    localDraft.value = { raw: '', base: valueSignature.value };
    draftState.value = 'valid';
    if (changed) dispatch('cleared');
    return;
  }
  const state = parseAndCommit(raw.trim());
  localDraft.value = { raw, base: state === 'valid' ? valueSignature.value : base };
  draftState.value = state;
}
function onInputKeydown(event: KeyboardEvent): void {
  if (event.key === 'ArrowDown' && props.mode !== 'time' && props.presentation === 'overlay') {
    event.preventDefault();
    open();
  } else if ((event.key === 'ArrowUp' || event.key === 'ArrowDown') && props.mode === 'time') {
    event.preventDefault();
    changeMinute(event.key === 'ArrowUp' ? 1 : -1);
  } else if (event.key === 'Enter') {
    finishEditing();
  } else if (event.key === 'Escape') {
    // Leave an unhandled Escape to the enclosing editor/dialog once our
    // picker is closed and there is no unfinished text to discard.
    const hasDraft =
      draftState.value !== 'valid' ||
      (localDraft.value !== null && localDraft.value!.raw !== formatValue());
    const wasOpen = isOpen.value;
    if (wasOpen || hasDraft) event.preventDefault();
    finishEditing();
    if (wasOpen) close(true);
  }
}
function toggle(): void {
  if (props.disabled || props.presentation !== 'overlay') return;
  if (isOpen.value) close(true);
  else open();
}
function onTriggerClick(event: MouseEvent): void {
  if (props.disabled || destroyed || props.presentation !== 'overlay') return;
  if (event.target instanceof Element && event.target.closest('button')) return;
  focus({ preventScroll: true });
  open();
}
function open(): void {
  if (props.disabled || destroyed || isOpen.value || props.presentation !== 'overlay') return;
  focusVisitActive = true;
  const active = document.activeElement;
  returnFocusElement = active instanceof HTMLElement && host.value!.contains(active) ? active : null;
  seedCalendarView();
  isOpen.value = true;
}
function close(returnFocus = false): void {
  if (!isOpen.value || props.presentation !== 'overlay') return;
  isOpen.value = false;
  hoverDate.value = null;
  finishEditing();
  if (returnFocus) {
    const target = returnFocusElement;
    queueMicrotask(() => {
      if (!destroyed && props.presentation === 'overlay')
        (target?.isConnected ? target : textInput.value!).focus();
    });
  }
}
function onPanelAttached(): void {
  if (destroyed || panelAttached || props.presentation !== 'overlay') return;
  panelAttached = true;
  dispatch('opened');
  if (props.mode !== 'time') queueMicrotask(() => focusActiveCell());
}
function onPanelDetached(): void {
  const attached = panelAttached;
  panelAttached = false;
  if (destroyed) return;
  isOpen.value = false;
  if (attached) dispatch('closed');
}
function onPickerEscape(event: Event): void {
  if (props.presentation === 'overlay') {
    event.stopPropagation();
    close(true);
  }
}
function onPickerFocusIn(): void {
  if (!props.disabled && !destroyed) focusVisitActive = true;
}
function onCompositeFocusOut(): void {
  queueMicrotask(() => {
    if (destroyed || !focusVisitActive) return;
    const active = document.activeElement;
    const insideHost = active instanceof Node && host.value!.contains(active);
    const panel = document.querySelector(`[data-neu-date-owner="${controlId.value}"]`);
    const insidePanel = active instanceof Node && !!panel?.contains(active);
    if (insideHost || insidePanel) return;
    focusVisitActive = false;
    if (draftState.value === 'valid' && localDraft.value) finishEditing();
    dispatch('touch');
  });
}
function clear(): void {
  if (props.disabled || props.readonly || destroyed) return;
  if (commitEmpty()) dispatch('cleared');
  resetEphemeral();
  if (props.presentation === 'overlay') close(true);
}
function reset(): void {
  resetEphemeral();
  isOpen.value = false;
  focusVisitActive = false;
}
function navigateMonth(delta: number): void {
  if (props.disabled || destroyed || props.mode === 'time') return;
  if (props.mode === 'month') {
    const next = shiftCivilMonth({ year: calendarYear.value, month: calendarMonth.value + 1 }, delta);
    if (!next) return;
    calendarYear.value = next.year;
    calendarMonth.value = next.month - 1;
    focusedMonth.value = next.month;
    return;
  }
  if (props.mode === 'year') {
    const next = calendarYear.value + delta;
    if (!validCivilYear(next)) return;
    calendarYear.value = next;
    focusedYear.value = next;
    return;
  }
  const previous = visibleInterval();
  const next = new Date(Date.UTC(calendarYear.value, calendarMonth.value + delta, 1));
  calendarYear.value = next.getUTCFullYear();
  calendarMonth.value = next.getUTCMonth();
  emitViewChange(previous);
}
function onMonthSelect(event: Event): void {
  if (props.disabled || props.mode === 'time') return;
  const month = Number((event.target as HTMLSelectElement).value);
  if (!Number.isInteger(month) || month < 0 || month > 11) return;
  const previous = visibleInterval();
  calendarMonth.value = month;
  emitViewChange(previous);
}
function onYearSelect(event: Event): void {
  if (props.disabled || props.mode === 'time') return;
  const year = Number((event.target as HTMLSelectElement).value);
  if (!Number.isInteger(year) || year < 1 || year > 9999) return;
  const previous = visibleInterval();
  calendarYear.value = year;
  emitViewChange(previous);
}
function selectCivilDate(date: CivilDate): void {
  if (props.mode === 'month' || props.mode === 'year') return;
  if (props.disabled || props.readonly || isDateDisabled(date)) return;
  activeDate.value = date;
  if (props.mode === 'multiple') {
    const values = readMultiple();
    const next = values.includes(date) ? values.filter((item) => item !== date) : [...values, date];
    commit(next);
    return;
  }
  if (props.mode === 'range') {
    const range = readRange();
    if (!range.start || range.end) commit({ start: date, end: null });
    else if (date < range.start) commit({ start: date, end: range.start });
    else commit({ start: range.start, end: date });
    hoverDate.value = null;
    return;
  }
  if (props.mode === 'datetime') {
    commit(localDateTime(`${date}T${readCurrentTime() ?? '00:00'}`));
    return;
  }
  commit(date);
  if (props.presentation === 'overlay') close(true);
}
function isMonthDisabled(month: number): boolean {
  const candidate = { year: calendarYear.value, month };
  if (!isCivilMonth(candidate)) return true;
  const min: unknown = props.min;
  const max: unknown = props.max;
  return (
    (isCivilMonth(min) && compareCivilMonth(candidate, min) < 0) ||
    (isCivilMonth(max) && compareCivilMonth(candidate, max) > 0)
  );
}
function isYearDisabled(year: number): boolean {
  const candidate = { year };
  if (!isCivilYear(candidate)) return true;
  const min: unknown = props.min;
  const max: unknown = props.max;
  return (
    (isCivilYear(min) && compareCivilYear(candidate, min) < 0) ||
    (isCivilYear(max) && compareCivilYear(candidate, max) > 0)
  );
}
function isMonthSelected(month: number): boolean {
  const value: unknown = applied.value;
  return isCivilMonth(value) && value.year === calendarYear.value && value.month === month;
}
function isYearSelected(year: number): boolean {
  const value: unknown = applied.value;
  return isCivilYear(value) && value.year === year;
}
function selectMonth(month: number): void {
  if (props.mode !== 'month' || props.disabled || props.readonly || isMonthDisabled(month)) return;
  focusedMonth.value = month;
  commit({ year: calendarYear.value, month });
  if (props.presentation === 'overlay') close(true);
}
function selectYear(year: number): void {
  if (props.mode !== 'year' || props.disabled || props.readonly || isYearDisabled(year)) return;
  focusedYear.value = year;
  commit({ year });
  if (props.presentation === 'overlay') close(true);
}
function onMonthKeydown(event: KeyboardEvent, month: number): void {
  const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 };
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    selectMonth(month);
    return;
  }
  let target: CivilMonth | null = null;
  if (event.key in moves)
    target = shiftCivilMonth({ year: calendarYear.value, month }, moves[event.key]);
  else if (event.key === 'Home')
    target = { year: calendarYear.value, month: Math.floor((month - 1) / 3) * 3 + 1 };
  else if (event.key === 'End')
    target = { year: calendarYear.value, month: Math.floor((month - 1) / 3) * 3 + 3 };
  else if (event.key === 'PageUp' || event.key === 'PageDown')
    target = shiftCivilMonth({ year: calendarYear.value, month }, event.key === 'PageUp' ? -12 : 12);
  if (!target) return;
  event.preventDefault();
  calendarYear.value = target.year;
  focusedMonth.value = target.month;
  queueMicrotask(() => focusPeriodCell('data-civil-month', target!.month));
}
function onYearKeydown(event: KeyboardEvent, year: number): void {
  const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 };
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    selectYear(year);
    return;
  }
  const page = yearPage.value;
  let target: number | null = null;
  if (event.key in moves) target = year + moves[event.key];
  else if (event.key === 'Home') target = page[0];
  else if (event.key === 'End') target = page.at(-1)!;
  else if (event.key === 'PageUp' || event.key === 'PageDown')
    target = year + (event.key === 'PageUp' ? -12 : 12);
  if (target === null || !validCivilYear(target)) return;
  event.preventDefault();
  calendarYear.value = target;
  focusedYear.value = target;
  queueMicrotask(() => focusPeriodCell('data-civil-year', target));
}
function applyPreset(preset: NeuDatePreset): void {
  if (props.disabled || props.readonly || props.mode !== 'range') return;
  const range = typeof preset.range === 'function' ? preset.range() : preset.range;
  if ((range.start && isDateDisabled(range.start)) || (range.end && isDateDisabled(range.end))) return;
  commit({ start: range.start, end: range.end });
  hoverDate.value = null;
}
function changeHour(delta: number): void {
  changeTime(delta * 60);
}
function changeMinute(delta: number): void {
  changeTime(delta * resolvedStep());
}
function onCalendarKeydown(event: KeyboardEvent, date: CivilDate): void {
  if (props.disabled) return;
  let next: CivilDate | null = null;
  if (event.key === 'ArrowLeft') next = addDays(date, -1);
  else if (event.key === 'ArrowRight') next = addDays(date, 1);
  else if (event.key === 'ArrowUp') next = addDays(date, -7);
  else if (event.key === 'ArrowDown') next = addDays(date, 7);
  else if (event.key === 'Home') next = addDays(date, -weekOffset(toUtcDate(date)));
  else if (event.key === 'End') next = addDays(date, 6 - weekOffset(toUtcDate(date)));
  else if (event.key === 'PageUp') next = addMonths(date, -1);
  else if (event.key === 'PageDown') next = addMonths(date, 1);
  else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    selectCivilDate(date);
    return;
  } else return;
  event.preventDefault();
  moveActive(next);
}
function isDateDisabled(date: CivilDate): boolean {
  const min = dateBoundary(props.min);
  const max = dateBoundary(props.max);
  if ((min && date < min) || (max && date > max)) return true;
  const disabled = props.disabledDates;
  return typeof disabled === 'function' ? disabled(date) : disabled.includes(date);
}
function parseAndCommit(raw: string): ParseState {
  try {
    if (props.mode === 'date') {
      const value = /^\d{4}-\d{2}-\d{2}$/.test(raw)
        ? civilDate(raw)
        : civilText.value.parseDate(raw, referenceYear());
      commit(value);
    } else if (props.mode === 'time') commit(localTime(raw));
    else if (props.mode === 'datetime') {
      const value = /^\d{4}-\d{2}-\d{2}[T ]/.test(raw)
        ? localDateTime(raw.replace(' ', 'T'))
        : civilText.value.parseDateTime(raw, referenceYear());
      commit(value);
    } else return 'invalid';
    return 'valid';
  } catch {
    return isIncompleteText(raw) ? 'incomplete' : 'invalid';
  }
}
function isIncompleteText(raw: string): boolean {
  if (props.mode === 'date') {
    if (/^\d{0,4}(?:-\d{0,2}(?:-\d{0,2})?)?$/.test(raw)) return raw.length < 10;
    return isCivilTextPrefix(raw) && !civilText.value.isCompleteDate(raw, referenceYear());
  }
  if (props.mode === 'time') return raw.length < 5 && /^\d{0,2}(?::\d{0,2}(?::\d{0,2})?)?$/.test(raw);
  if (props.mode === 'datetime') {
    return (
      isCivilTextPrefix(raw) &&
      !/\p{Decimal_Number}{1,2}:\p{Decimal_Number}{2}(?::\p{Decimal_Number}{2})?$/u.test(raw)
    );
  }
  return false;
}
function isCivilTextPrefix(raw: string): boolean {
  return (
    (props.dateFormat !== 'short' || /\p{N}/u.test(raw)) &&
    /^[\p{L}\p{M}\p{N}\p{P}\p{Z}\p{Cf}]+$/u.test(raw)
  );
}
function referenceYear(): number {
  return Number((readDate() ?? todayCivil).slice(0, 4));
}
function finishEditing(): void {
  localDraft.value = null;
  draftState.value = 'valid';
  textInput.value!.value = displayText.value;
}
function commit(
  next:
    | CivilDate
    | LocalTime
    | LocalDateTime
    | readonly CivilDate[]
    | CivilDateRange
    | CivilMonth
    | CivilYear,
): boolean {
  if (sameValue(applied.value, next)) return false;
  setValue(next as V);
  return true;
}
function commitEmpty(): boolean {
  const next = emptyDateValue(props.mode) as V;
  if (sameValue(applied.value, next)) return false;
  setValue(next);
  return true;
}
function sameValue(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (Array.isArray(left) && Array.isArray(right))
    return left.length === right.length && left.every((value, index) => Object.is(value, right[index]));
  if (isRangeObject(left) && isRangeObject(right))
    return Object.is(left.start, right.start) && Object.is(left.end, right.end);
  if (isCivilMonth(left) && isCivilMonth(right))
    return left.year === right.year && left.month === right.month;
  if (isCivilYear(left) && isCivilYear(right)) return left.year === right.year;
  return false;
}
function isEmptyValue(): boolean {
  const value: unknown = applied.value;
  if (props.mode === 'multiple') return !Array.isArray(value) || value.length === 0;
  if (props.mode === 'range') {
    const range = readRange();
    return !range.start && !range.end;
  }
  return value === null;
}
function readDate(): CivilDate | null {
  const value: unknown = applied.value;
  if (props.mode === 'date') return isCivilDate(value) ? value : null;
  if (props.mode === 'datetime' && isLocalDateTime(value)) return civilDate(value.slice(0, 10));
  return null;
}
function readCurrentTime(): LocalTime | null {
  const value: unknown = applied.value;
  if (props.mode === 'time') return isLocalTime(value) ? value : null;
  if (props.mode === 'datetime' && isLocalDateTime(value)) return localTime(value.slice(11));
  return null;
}
function readMultiple(): readonly CivilDate[] {
  const value: unknown = applied.value;
  return Array.isArray(value) && value.every(isCivilDate) ? value : [];
}
function readRange(): CivilDateRange {
  const value: unknown = applied.value;
  if (!isRangeObject(value)) return { start: null, end: null };
  return {
    start: isCivilDate(value.start) ? value.start : null,
    end: isCivilDate(value.end) ? value.end : null,
  };
}
function isRangeObject(value: unknown): value is CivilDateRange {
  return typeof value === 'object' && value !== null && 'start' in value && 'end' in value;
}
function formatValue(): string {
  const value: unknown = applied.value;
  if (props.mode === 'month') {
    if (!isCivilMonth(value)) return '';
    const label = monthOptions.value[value.month - 1]?.label;
    return label ? `${label} ${value.year}` : '';
  }
  if (props.mode === 'year') return isCivilYear(value) ? String(value.year) : '';
  if (props.mode === 'date') return isCivilDate(value) ? formatCivil(value) : '';
  if (props.mode === 'time') return isLocalTime(value) ? value : '';
  if (props.mode === 'datetime') {
    if (!isLocalDateTime(value)) return '';
    return `${formatCivil(civilDate(value.slice(0, 10)))}, ${value.slice(11)}`;
  }
  if (props.mode === 'multiple')
    return readMultiple()
      .map((date) => formatCivil(date))
      .join(', ');
  const range = readRange();
  if (!range.start && !range.end) return '';
  if (!range.start) return formatCivil(range.end!);
  if (!range.end) return formatCivil(range.start);
  return `${formatCivil(range.start)} – ${formatCivil(range.end)}`;
}
function formatCivil(value: CivilDate): string {
  return civilFormatter.value.format(toUtcDate(value));
}
function buildCalendarDays(): CalendarCell[] {
  const year = calendarYear.value;
  const month = calendarMonth.value;
  const first = new Date(Date.UTC(year, month, 1));
  const offset = weekOffset(first);
  const firstCell = new Date(Date.UTC(year, month, 1 - offset));
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(firstCell.getTime());
    date.setUTCDate(firstCell.getUTCDate() + index);
    const value = fromUtcDate(date);
    const range = readRange();
    const previewEnd = range.end ?? hoverDate.value;
    const lower =
      range.start && previewEnd ? (range.start < previewEnd ? range.start : previewEnd) : null;
    const upper =
      range.start && previewEnd ? (range.start < previewEnd ? previewEnd : range.start) : null;
    return {
      civil: value,
      day: date.getUTCDate(),
      inMonth: date.getUTCMonth() === month,
      today: value === todayCivil,
      selected: isSelected(value),
      rangeStart: range.start === value,
      rangeEnd: range.end === value,
      inRange: !!lower && !!upper && value > lower && value < upper,
      disabled: isDateDisabled(value),
      label: formatDayLabel(value),
    };
  });
}
function isSelected(value: CivilDate): boolean {
  if (props.mode === 'multiple') return readMultiple().includes(value);
  if (props.mode === 'range') {
    const range = readRange();
    return range.start === value || range.end === value;
  }
  return readDate() === value;
}
function formatDayLabel(value: CivilDate): string {
  return new Intl.DateTimeFormat(resolvedLocale.value, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(toUtcDate(value));
}
function seedCalendarView(): void {
  const anchor = initialViewAnchor();
  calendarYear.value = anchor.year;
  calendarMonth.value = anchor.monthIndex;
  focusedMonth.value = anchor.monthIndex + 1;
  focusedYear.value = anchor.year;
  if (props.mode === 'month' || props.mode === 'year') return;
  const range = readRange();
  const date = readDate() ?? readMultiple()[0] ?? range.start ?? todayCivil;
  const parsed = toUtcDate(date);
  calendarYear.value = parsed.getUTCFullYear();
  calendarMonth.value = parsed.getUTCMonth();
  activeDate.value = date;
}
function visibleInterval(): NeuDateViewChangeEvent {
  const cells = buildCalendarDays();
  return { start: cells[0].civil, end: addDays(cells.at(-1)!.civil, 1) };
}
function emitViewChange(previous: NeuDateViewChangeEvent): void {
  if (!isOpen.value || destroyed) return;
  const next = visibleInterval();
  if (next.start !== previous.start || next.end !== previous.end) dispatch('viewChange', next);
}
function moveActive(candidate: CivilDate): void {
  let next = candidate;
  const direction = candidate < activeDate.value ? -1 : 1;
  for (let attempts = 0; attempts < 366 && isDateDisabled(next); attempts += 1)
    next = addDays(next, direction);
  const previous = visibleInterval();
  const parsed = toUtcDate(next);
  // The published picker schedules focus against the current grid before rendering a new month.
  queueMicrotask(() => focusActiveCell());
  calendarYear.value = parsed.getUTCFullYear();
  calendarMonth.value = parsed.getUTCMonth();
  activeDate.value = next;
  emitViewChange(previous);
}
function focusActiveCell(): void {
  if (destroyed || props.presentation !== 'overlay' || !isOpen.value) return;
  if (props.mode === 'month') {
    focusPeriodCell('data-civil-month', focusedMonth.value);
    return;
  }
  if (props.mode === 'year') {
    focusPeriodCell('data-civil-year', focusedYear.value);
    return;
  }
  document
    .querySelector<HTMLElement>(
      `[data-neu-date-owner="${controlId.value}"] [data-civil-date="${activeDate.value}"]`,
    )
    ?.focus();
}
function focusPeriodCell(attribute: 'data-civil-month' | 'data-civil-year', value: number): void {
  if (destroyed) return;
  document
    .querySelector<HTMLElement>(`[data-neu-date-owner="${controlId.value}"] [${attribute}="${value}"]`)
    ?.focus();
}
function initialViewAnchor(): { year: number; monthIndex: number } {
  const value: unknown = applied.value;
  if (props.mode === 'month') {
    const min: unknown = props.min;
    const max: unknown = props.max;
    const today = { year: initialToday.getFullYear(), month: initialToday.getMonth() + 1 };
    const chosen = isCivilMonth(value) ? value : today;
    const bounded =
      isCivilMonth(min) && compareCivilMonth(chosen, min) < 0
        ? min
        : isCivilMonth(max) && compareCivilMonth(chosen, max) > 0
          ? max
          : chosen;
    return { year: bounded.year, monthIndex: bounded.month - 1 };
  }
  if (props.mode === 'year') {
    const min: unknown = props.min;
    const max: unknown = props.max;
    const chosen = isCivilYear(value) ? value : { year: initialToday.getFullYear() };
    const bounded =
      isCivilYear(min) && compareCivilYear(chosen, min) < 0
        ? min
        : isCivilYear(max) && compareCivilYear(chosen, max) > 0
          ? max
          : chosen;
    return { year: bounded.year, monthIndex: initialToday.getMonth() };
  }
  const range = readRange();
  const date = readDate() ?? readMultiple()[0] ?? range.start ?? todayCivil;
  return { year: Number(date.slice(0, 4)), monthIndex: Number(date.slice(5, 7)) - 1 };
}
function changeTime(deltaMinutes: number): void {
  if (props.disabled || props.readonly || (props.mode !== 'time' && props.mode !== 'datetime')) return;
  const current = readCurrentTime() ?? localTime('00:00');
  const seconds = current.length === 8 ? current.slice(6) : '';
  const total = Number(current.slice(0, 2)) * 60 + Number(current.slice(3, 5));
  const nextTotal = (((total + deltaMinutes) % 1440) + 1440) % 1440;
  const next = localTime(
    `${String(Math.floor(nextTotal / 60)).padStart(2, '0')}:${String(nextTotal % 60).padStart(2, '0')}${seconds ? `:${seconds}` : ''}`,
  );
  if (props.mode === 'time') commit(next);
  else commit(localDateTime(`${readDate() ?? todayCivil}T${next}`));
}
function resolvedStep(): number {
  return Number.isFinite(props.step) && props.step > 0 ? Math.max(1, Math.trunc(props.step)) : 1;
}
function drumSlots(value: number, max: number): DrumSlot[] {
  return [-1, 0, 1].map((offset) => {
    const next = (((value + offset) % max) + max) % max;
    return { value: next, offset, label: String(next).padStart(2, '0') };
  });
}
function dateBoundary(value: unknown): CivilDate | null {
  if (isCivilDate(value)) return value;
  return isLocalDateTime(value) ? civilDate(value.slice(0, 10)) : null;
}
function resetEphemeral(): void {
  localDraft.value = null;
  draftState.value = 'valid';
  hoverDate.value = null;
}
function addDays(value: CivilDate, amount: number): CivilDate {
  const date = toUtcDate(value);
  date.setUTCDate(date.getUTCDate() + amount);
  return fromUtcDate(date);
}
function addMonths(value: CivilDate, amount: number): CivilDate {
  const date = toUtcDate(value);
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + amount);
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay));
  return fromUtcDate(date);
}
function toUtcDate(value: CivilDate): Date {
  const date = new Date(0);
  date.setUTCFullYear(
    Number(value.slice(0, 4)),
    Number(value.slice(5, 7)) - 1,
    Number(value.slice(8, 10)),
  );
  return date;
}
function fromUtcDate(value: Date): CivilDate {
  return civilDate(
    `${String(value.getUTCFullYear()).padStart(4, '0')}-${String(value.getUTCMonth() + 1).padStart(2, '0')}-${String(value.getUTCDate()).padStart(2, '0')}`,
  );
}
function normalizedFirstDay(): number {
  return Math.min(6, Math.max(0, Math.trunc(props.firstDayOfWeek)));
}
function weekOffset(value: Date): number {
  return (value.getUTCDay() - normalizedFirstDay() + 7) % 7;
}
function capitalize(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}
watch(
  () => props.presentation,
  () => {
    isOpen.value = false;
  },
);
watch(
  initialViewAnchor,
  (anchor) => {
    calendarYear.value = anchor.year;
    calendarMonth.value = anchor.monthIndex;
  },
  { flush: 'sync' },
);
onBeforeUnmount(() => {
  destroyed = true;
  isOpen.value = false;
  localDraft.value = null;
  hoverDate.value = null;
});
defineExpose({
  todayCivil,
  isOpen,
  viewYear: calendarYear,
  viewMonth: calendarMonth,
  focusedMonth,
  focusedYear,
  activeDate,
  hoverDate,
  draftState,
  controlId,
  panelId,
  errorId,
  hintId,
  resolvedLocale,
  hasError,
  resolvedDescribedBy,
  textReadonly,
  valueSignature,
  hasValue,
  displayText,
  placeholderText,
  texts,
  monthLabel,
  monthOptions,
  monthRows,
  yearOptions,
  yearPage,
  yearRows,
  yearPageLabel,
  weekdays,
  calendarDays: allDays,
  calendarWeeks: weeks,
  currentTime: timeValue,
  hourSlots,
  minuteSlots,
  rangeAnnouncement,
  beginEditing,
  focus,
  onTextInput,
  onInputKeydown,
  toggle,
  open,
  close,
  onPanelAttached,
  onPanelDetached,
  onPickerEscape,
  onPickerFocusIn,
  onCompositeFocusOut,
  clear,
  reset,
  navigateMonth,
  onMonthSelect,
  onYearSelect,
  selectCivilDate,
  isMonthDisabled,
  isYearDisabled,
  isMonthSelected,
  isYearSelected,
  selectMonth,
  selectYear,
  onMonthKeydown,
  onYearKeydown,
  applyPreset,
  changeHour,
  changeMinute,
  onCalendarKeydown,
  isDateDisabled,
});
</script>
<template>
  <neu-date-input
    ref="host"
    class="neu-date-input-host"
    :class="{ 'neu-date-input-host--sm': size === 'sm', 'neu-date-input-host--lg': size === 'lg' }"
    :hidden="hidden"
    @focusout="onCompositeFocusOut"
    ><template v-if="!floatingLabel && label"
      ><label class="neu-date-input__label" :for="controlId">{{ label }}</label></template
    ><div
      cdkoverlayorigin=""
      class="neu-date-input"
      :class="{
        'neu-date-input--open': isOpen && presentation === 'overlay',
        'neu-date-input--inline': presentation === 'inline',
        'neu-date-input--disabled': disabled,
        'neu-date-input--readonly': readonly,
        'neu-date-input--error': hasError,
        'neu-date-input--has-value': hasValue,
        'neu-date-input--float': floatingLabel,
      }"
      ref="origin"
      ><div class="neu-date-input__trigger" @click="onTriggerClick($event)"
        ><span class="neu-date-input__icon" aria-hidden="true"
          ><svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            focusable="false"
          >
            <template v-if="mode === 'time'">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </template>
            <template v-else>
              <rect x="3" y="5" width="18" height="16" rx="2" />
              <path d="M16 3v4M8 3v4M3 11h18" />
            </template></svg></span
        ><input
          class="neu-date-input__field"
          type="text"
          autocomplete="off"
          :id="controlId"
          :name="name || undefined"
          :placeholder="floatingLabel ? undefined : placeholderText"
          :required="required"
          :readonly="textReadonly"
          :aria-label="label || ariaLabel || undefined"
          :aria-describedby="resolvedDescribedBy || undefined"
          :role="presentation === 'overlay' ? 'combobox' : undefined"
          :aria-autocomplete="presentation === 'overlay' ? 'none' : undefined"
          :aria-expanded="presentation === 'overlay' ? isOpen : undefined"
          :aria-haspopup="presentation === 'overlay' ? 'dialog' : undefined"
          :aria-controls="presentation === 'overlay' ? panelId : undefined"
          :aria-invalid="hasError ? 'true' : undefined"
          :aria-required="required ? 'true' : undefined"
          :aria-readonly="readonly ? 'true' : undefined"
          :aria-busy="pending ? 'true' : undefined"
          :disabled="disabled"
          v-live-value="displayText"
          @focus="beginEditing()"
          @input="onTextInput($event)"
          @keydown="onInputKeydown($event)"
          ref="textInput" /><template v-if="hasValue && !disabled && !readonly"
          ><button
            type="button"
            class="neu-date-input__clear"
            :aria-label="texts.clear"
            @click="clear()"
            >{{ ' × ' }}</button
          ></template
        ><template v-if="presentation === 'overlay'"
          ><button
            type="button"
            class="neu-date-input__open"
            :disabled="disabled"
            :aria-label="texts.chooseDate"
            :aria-expanded="isOpen"
            :aria-controls="panelId"
            @click="toggle()"
            ><svg
              class="neu-date-input__chevron"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
              focusable="false"
            >
              <polyline points="6 9 12 15 18 9" /></svg></button></template></div
      ><template v-if="floatingLabel && label"
        ><label class="neu-date-input__float-label" :for="controlId">{{ label }}</label></template
      ></div
    ><template v-if="hasError && errorMessage"
      ><p class="neu-date-input__error" role="alert" :id="errorId">{{ errorMessage }}</p></template
    ><template v-else-if="hint"
      ><p class="neu-date-input__hint" :id="hintId">{{ hint }}</p></template
    >
    <Surface
      v-if="presentation === 'inline' || isOpen"
      :origin="origin"
      :inline="presentation === 'inline'"
      :pane-id="isOpen ? paneId : ''"
      @outside="close(true)"
      @dismiss="close(false)"
      @attached="onPanelAttached"
      @detached="onPanelDetached"
      ><div
        class="neu-date-input__panel"
        :id="panelId"
        :data-neu-date-owner="controlId"
        :role="presentation === 'inline' ? 'group' : 'dialog'"
        :aria-modal="presentation === 'overlay' ? 'true' : undefined"
        :aria-label="texts.chooseDate"
        :class="{
          'neu-date-input__panel--time-only': mode === 'time',
          'neu-date-input__panel--inline': presentation === 'inline',
        }"
        @focusin="onPickerFocusIn()"
        @focusout="onCompositeFocusOut()"
        @keydown.esc="onPickerEscape($event)"
        ><template v-if="presets.length && mode === 'range'"
          ><div class="neu-drp__presets" role="list"
            ><template v-for="(preset, $index) in presets" :key="preset.label"
              ><button
                type="button"
                class="neu-drp__preset"
                :disabled="readonly"
                @click="applyPreset(preset)"
                >{{ ' ' }}{{ preset.label }}{{ ' ' }}</button
              ></template
            ></div
          ></template
        ><template v-if="mode !== 'time'"
          ><div class="neu-date-input__calendar"
            ><div class="neu-date-input__cal-nav"
              ><button
                type="button"
                class="neu-date-input__cal-arrow"
                :aria-label="mode === 'year' ? texts.prevYearPage : texts.prevMonth"
                :disabled="disabled"
                @click="navigateMonth(mode === 'year' ? -12 : mode === 'month' ? -12 : -1)"
                ><svg
                  aria-hidden="true"
                  width="1em"
                  height="1em"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <polyline points="15 6 9 12 15 18" /></svg></button
              ><template v-if="mode === 'month' || mode === 'year'"
                ><span class="neu-date-input__cal-title" aria-live="polite"
                  >{{ ' ' }}{{ mode === 'month' ? calendarYear : yearPageLabel }}{{ ' ' }}</span
                ></template
              ><template v-else-if="showMonthYearPicker"
                ><span class="neu-date-input__cal-title neu-date-input__cal-title--pickers"
                  ><select
                    class="neu-date-input__picker"
                    :aria-label="texts.chooseMonth"
                    v-live-value="calendarMonth"
                    @change="onMonthSelect($event)"
                    ><template v-for="(month, $index) in monthOptions" :key="month.value"
                      ><option :value="month.value">{{ month.label }}</option></template
                    ></select
                  ><select
                    class="neu-date-input__picker"
                    :aria-label="texts.chooseYear"
                    v-live-value="calendarYear"
                    @change="onYearSelect($event)"
                    ><template v-for="(year, $index) in yearOptions" :key="year"
                      ><option :value="year">{{ year }}</option></template
                    ></select
                  ></span
                ></template
              ><template v-else
                ><span class="neu-date-input__cal-title" aria-live="polite">{{
                  monthLabel
                }}</span></template
              ><button
                type="button"
                class="neu-date-input__cal-arrow"
                :aria-label="mode === 'year' ? texts.nextYearPage : texts.nextMonth"
                :disabled="disabled"
                @click="navigateMonth(mode === 'year' ? 12 : mode === 'month' ? 12 : 1)"
                ><svg
                  aria-hidden="true"
                  width="1em"
                  height="1em"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <polyline points="9 6 15 12 9 18" /></svg></button></div
            ><template v-if="mode === 'month'"
              ><div class="neu-date-input__period-grid neu-date-input__period-grid--month" role="grid"
                ><template v-for="(row, $index) in monthRows" :key="$index"
                  ><div class="neu-date-input__period-row" role="row"
                    ><template v-for="(month, $index) in row" :key="month.value"
                      ><button
                        type="button"
                        role="gridcell"
                        class="neu-date-input__period-cell"
                        :data-civil-month="month.value + 1"
                        :aria-label="month.label + ' ' + calendarYear"
                        :aria-selected="isMonthSelected(month.value + 1)"
                        :disabled="disabled"
                        :aria-disabled="
                          readonly || isMonthDisabled(month.value + 1) ? 'true' : undefined
                        "
                        :tabindex="focusedMonth === month.value + 1 ? 0 : -1"
                        @click="selectMonth(month.value + 1)"
                        @keydown="onMonthKeydown($event, month.value + 1)"
                        >{{ month.label }}</button
                      ></template
                    ></div
                  ></template
                ></div
              ></template
            ><template v-else-if="mode === 'year'"
              ><div class="neu-date-input__period-grid neu-date-input__period-grid--year" role="grid"
                ><template v-for="(row, $index) in yearRows" :key="$index"
                  ><div class="neu-date-input__period-row" role="row"
                    ><template v-for="(year, $index) in row" :key="$index"
                      ><button
                        type="button"
                        role="gridcell"
                        class="neu-date-input__period-cell"
                        :data-civil-year="year"
                        :aria-label="String(year)"
                        :aria-selected="isYearSelected(year)"
                        :disabled="disabled"
                        :aria-disabled="readonly || isYearDisabled(year) ? 'true' : undefined"
                        :tabindex="focusedYear === year ? 0 : -1"
                        @click="selectYear(year)"
                        @keydown="onYearKeydown($event, year)"
                        >{{ year }}</button
                      ></template
                    ></div
                  ></template
                ></div
              ></template
            ><template v-else
              ><div
                class="neu-date-input__cal-weekdays"
                aria-hidden="true"
                :class="{ 'neu-date-input__cal-weekdays--numbered': showWeekNumbers }"
                ><template v-if="showWeekNumbers"><span /></template
                ><template v-for="(day, $index) in weekdays" :key="$index"
                  ><span>{{ day }}</span></template
                ></div
              ><div
                class="neu-date-input__cal-grid"
                role="grid"
                :aria-multiselectable="mode === 'multiple' || mode === 'range' ? 'true' : undefined"
                :class="{ 'neu-date-input__cal-grid--numbered': showWeekNumbers }"
                ><template v-for="(week, $index) in weeks" :key="$index"
                  ><div class="neu-date-input__cal-week" role="row"
                    ><template v-if="showWeekNumbers"
                      ><span class="neu-date-input__week-number" aria-hidden="true">{{
                        week.number
                      }}</span></template
                    ><template v-for="(cell, $index) in week.cells" :key="cell.civil"
                      ><button
                        type="button"
                        role="gridcell"
                        class="neu-date-input__cal-day"
                        :disabled="cell.disabled"
                        :tabindex="cell.civil === activeDate ? 0 : -1"
                        :data-civil-date="cell.civil"
                        :aria-label="cell.label"
                        :aria-selected="cell.selected"
                        :aria-current="cell.today ? 'date' : undefined"
                        :class="{
                          'neu-date-input__cal-day--other': !cell.inMonth,
                          'neu-date-input__cal-day--today': cell.today,
                          'neu-date-input__cal-day--selected': cell.selected,
                          'neu-drp__cell--range-start': cell.rangeStart,
                          'neu-drp__cell--range-end': cell.rangeEnd,
                          'neu-drp__cell--in-range': cell.inRange,
                        }"
                        @click="selectCivilDate(cell.civil)"
                        @mouseenter="hoverDate = cell.disabled ? null : cell.civil"
                        @keydown="onCalendarKeydown($event, cell.civil)"
                        >{{ cell.day }}</button
                      ></template
                    ></div
                  ></template
                ></div
              ></template
            ><div class="neu-date-input__cal-footer"
              ><button
                type="button"
                class="neu-date-input__cal-footer-btn"
                :disabled="readonly"
                @click="clear()"
                >{{ texts.clear }}</button
              ><template v-if="mode !== 'month' && mode !== 'year'"
                ><button
                  type="button"
                  class="neu-date-input__cal-footer-btn neu-date-input__cal-footer-btn--today"
                  :disabled="readonly || isDateDisabled(todayCivil)"
                  @click="selectCivilDate(todayCivil)"
                  >{{ texts.today }}</button
                ></template
              ></div
            ><template v-if="mode === 'range'"
              ><p class="neu-date-input__range-announcement" aria-live="polite">{{
                rangeAnnouncement
              }}</p></template
            ></div
          ></template
        ><template v-if="mode === 'time' || mode === 'datetime'"
          ><div class="neu-date-input__time" role="group" :aria-label="texts.chooseTime"
            ><div class="neu-date-input__drum"
              ><button
                type="button"
                class="neu-date-input__drum-arrow"
                :disabled="readonly"
                :aria-label="texts.prevHour"
                @click="changeHour(-1)"
                ><svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                  focusable="false"
                >
                  <polyline points="6 15 12 9 18 15" /></svg></button
              ><div class="neu-date-input__drum-track"
                ><template v-for="(slot, $index) in hourSlots" :key="slot.offset"
                  ><button
                    type="button"
                    class="neu-date-input__drum-item"
                    :disabled="readonly"
                    :class="{
                      'neu-date-input__drum-item--adjacent': slot.offset !== 0,
                      'neu-date-input__drum-item--selected': slot.offset === 0,
                    }"
                    @click="slot.offset && changeHour(slot.offset)"
                    >{{ slot.label }}</button
                  ></template
                ></div
              ><button
                type="button"
                class="neu-date-input__drum-arrow"
                :disabled="readonly"
                :aria-label="texts.nextHour"
                @click="changeHour(1)"
                ><svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                  focusable="false"
                >
                  <polyline points="6 9 12 15 18 9" /></svg></button></div
            ><span class="neu-date-input__time-colon">:</span
            ><div class="neu-date-input__drum"
              ><button
                type="button"
                class="neu-date-input__drum-arrow"
                :disabled="readonly"
                :aria-label="texts.prevMinute"
                @click="changeMinute(-1)"
                ><svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                  focusable="false"
                >
                  <polyline points="6 15 12 9 18 15" /></svg></button
              ><div class="neu-date-input__drum-track"
                ><template v-for="(slot, $index) in minuteSlots" :key="slot.offset"
                  ><button
                    type="button"
                    class="neu-date-input__drum-item"
                    :disabled="readonly"
                    :class="{
                      'neu-date-input__drum-item--adjacent': slot.offset !== 0,
                      'neu-date-input__drum-item--selected': slot.offset === 0,
                    }"
                    @click="slot.offset && changeMinute(slot.offset)"
                    >{{ slot.label }}</button
                  ></template
                ></div
              ><button
                type="button"
                class="neu-date-input__drum-arrow"
                :disabled="readonly"
                :aria-label="texts.nextMinute"
                @click="changeMinute(1)"
                ><svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                  focusable="false"
                >
                  <polyline points="6 9 12 15 18 9" /></svg></button></div></div></template></div
    ></Surface>
  </neu-date-input>
</template>
<style lang="scss" src="./neu-date-input.component.scss"></style>
