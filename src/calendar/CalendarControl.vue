<script setup lang="ts">
import { ref, computed, inject } from 'vue';
import { NEURAL_LOCALE } from '../foundation/locale';
import { useInitialTime } from '../foundation/temporal';
import type {
  NeuCalendarLabels,
  NeuCalendarLabelOverrides,
  NeuCalendarEvent,
  NeuCalendarView,
} from './types';
interface NormalizedCalendarEvent extends Omit<NeuCalendarEvent, 'start' | 'end'> {
  start: Date;
  end?: Date;
}

interface CalendarDayCell {
  date: Date;
  inCurrentMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  events: NormalizedCalendarEvent[];
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  );
}

function addDays(date: Date, amount: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

function addMonths(date: Date, amount: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + amount, date.getDate());
}

function startOfWeek(date: Date, firstDayOfWeek = 1): Date {
  const normalized = startOfDay(date);
  const day = normalized.getDay();
  const firstDay = Math.min(6, Math.max(0, Math.trunc(firstDayOfWeek)));
  return addDays(normalized, -((day - firstDay + 7) % 7));
}

const EN_CALENDAR_LABELS: NeuCalendarLabels = {
  previousButtonAriaLabel: 'Previous',
  nextButtonAriaLabel: 'Next',
  todayButton: 'Today',
  allDay: 'All day',
  noEvents: 'No events',
  eventCount: (count) => `${count} ${count === 1 ? 'event' : 'events'}`,
  moreEvents: (count) => `+${count} more`,
};

const ES_CALENDAR_LABELS: NeuCalendarLabels = {
  previousButtonAriaLabel: 'Anterior',
  nextButtonAriaLabel: 'Siguiente',
  todayButton: 'Hoy',
  allDay: 'Todo el dia',
  noEvents: 'Sin eventos',
  eventCount: (count) => `${count} evento${count === 1 ? '' : 's'}`,
  moreEvents: (count) => `+${count} mas`,
};

function defaultCalendarLabels(locale: string): NeuCalendarLabels {
  return locale.toLowerCase().startsWith('es') ? ES_CALENDAR_LABELS : EN_CALENDAR_LABELS;
}
const props = withDefaults(
  defineProps<{
    events?: NeuCalendarEvent[];
    view?: NeuCalendarView;
    selectedDate?: Date | string;
    locale?: string;
    maxVisibleEvents?: number;
    showHeader?: boolean;
    labels?: NeuCalendarLabelOverrides;
    firstDayOfWeek?: number;
  }>(),
  {
    events: () => [],
    view: 'month',
    maxVisibleEvents: 3,
    showHeader: true,
    labels: () => ({}),
    firstDayOfWeek: 1,
  },
);
const dispatch = defineEmits<{ selectedDateChange: [Date]; eventClick: [NeuCalendarEvent] }>();
const temporal = useInitialTime();
const defaultLocale = inject(NEURAL_LOCALE, 'en-US');
const agenda = ref<HTMLElement>();
const selectedDate = computed(() => props.selectedDate ?? temporal.today());
const locale = computed(() => props.locale ?? defaultLocale);
const eventDateKeyFormatter = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: temporal.timeZone(),
});
const appliedDate = computed(() => coerceDate(selectedDate.value));
const resolvedLabels = computed<NeuCalendarLabels>(() => ({
  ...defaultCalendarLabels(locale.value),
  ...props.labels,
}));
const normalizedEvents = computed<NormalizedCalendarEvent[]>(() =>
  props.events
    .map((event) => ({
      ...event,
      start: coerceEventDate(event.start),
      end: event.end ? coerceEventDate(event.end) : undefined,
    }))
    .sort((a, b) => a.start.getTime() - b.start.getTime()),
);
const eventsByDate = computed(() => {
  const index = new Map<string, NormalizedCalendarEvent[]>();
  for (const event of normalizedEvents.value) {
    const key = eventDateKey(event.start);
    const events = index.get(key);
    if (events) events.push(event);
    else index.set(key, [event]);
  }
  return index;
});
const weekdayFormatter = computed(() => new Intl.DateTimeFormat(locale.value, { weekday: 'short' }));
const agendaLabelFormatter = computed(
  () =>
    new Intl.DateTimeFormat(locale.value, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    }),
);
const monthLabelFormatter = computed(
  () => new Intl.DateTimeFormat(locale.value, { month: 'long', year: 'numeric' }),
);
const shortDateFormatter = computed(
  () => new Intl.DateTimeFormat(locale.value, { month: 'short', day: 'numeric' }),
);
const eventTimeFormatter = computed(
  () =>
    new Intl.DateTimeFormat(locale.value, {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: temporal.timeZone(),
    }),
);
const dayAriaFormatter = computed(
  () =>
    new Intl.DateTimeFormat(locale.value, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }),
);
const weekdays = computed(() => {
  const base = startOfWeek(new Date(2026, 0, 4), props.firstDayOfWeek);
  const formatter = weekdayFormatter.value;
  return Array.from({ length: 7 }, (_, index) => formatter.format(addDays(base, index)));
});
const monthDays = computed<CalendarDayCell[]>(() => {
  const selected = appliedDate.value;
  const firstDayOfMonth = new Date(selected.getFullYear(), selected.getMonth(), 1);
  const gridStart = startOfWeek(firstDayOfMonth, props.firstDayOfWeek);
  return Array.from({ length: 42 }, (_, index) => {
    const date = addDays(gridStart, index);
    return buildDayCell(date, date.getMonth() === selected.getMonth());
  });
});
const weekDays = computed<CalendarDayCell[]>(() => {
  const start = startOfWeek(appliedDate.value, props.firstDayOfWeek);
  return Array.from({ length: 7 }, (_, index) => buildDayCell(addDays(start, index), true));
});
const selectedDay = computed<CalendarDayCell>(() => buildDayCell(appliedDate.value, true));
const selectedDayEvents = computed<NormalizedCalendarEvent[]>(() => selectedDay.value.events);
const selectedAgendaLabel = computed(() => agendaLabelFormatter.value.format(appliedDate.value));
const currentLabel = computed(() => {
  const selected = appliedDate.value;
  if (props.view === 'month') {
    return monthLabelFormatter.value.format(selected);
  }

  const weekStart = startOfWeek(selected, props.firstDayOfWeek);
  const weekEnd = addDays(weekStart, 6);
  const formatter = shortDateFormatter.value;
  return `${formatter.format(weekStart)} - ${formatter.format(weekEnd)}`;
});
function prev(): void {
  selectDate(props.view === 'month' ? addMonths(appliedDate.value, -1) : addDays(appliedDate.value, -7));
}
function next(): void {
  selectDate(props.view === 'month' ? addMonths(appliedDate.value, 1) : addDays(appliedDate.value, 7));
}
function today(): void {
  selectDate(temporal.today());
}
function selectDate(date: Date): void {
  const nextDate = startOfDay(date);
  dispatch('selectedDateChange', nextDate);
}
function openDay(date: Date): void {
  selectDate(date);
  revealAgenda();
}
function visibleEvents(events: NormalizedCalendarEvent[]): NormalizedCalendarEvent[] {
  return events.slice(0, props.maxVisibleEvents);
}
function monthVisibleEvents(events: NormalizedCalendarEvent[]): NormalizedCalendarEvent[] {
  return events.slice(0, monthVisibleEventLimit(events.length));
}
function formatEventMeta(event: NormalizedCalendarEvent): string {
  if (event.meta) return event.meta;
  if (event.allDay) return resolvedLabels.value.allDay;
  return eventTimeFormatter.value.format(event.start);
}
function eventTooltip(event: NormalizedCalendarEvent): string {
  const meta = formatEventMeta(event);
  return meta ? `${event.title} · ${meta}` : event.title;
}
function formatWeekDate(date: Date): string {
  return shortDateFormatter.value.format(date);
}
function formatDayAriaLabel(day: CalendarDayCell): string {
  const dateLabel = dayAriaFormatter.value.format(day.date);
  const eventLabel = resolvedLabels.value.eventCount(day.events.length);
  return `${dateLabel}, ${eventLabel}`;
}
function onDaySpace(event: Event, date: Date): void {
  event.preventDefault();
  openDay(date);
}
function onDayKeydown(event: KeyboardEvent, date: Date): void {
  if (event.key === 'Enter') {
    event.preventDefault();
    openDay(date);
    return;
  }

  if (event.key === ' ' || event.key === 'Spacebar') {
    onDaySpace(event, date);
  }
}
function onEventClick(event: MouseEvent, calendarEvent: NormalizedCalendarEvent): void {
  event.stopPropagation();
  // The consumer decides whether the event's date becomes the applied agenda date.
  selectDate(eventCalendarDate(calendarEvent.start));
  revealAgenda();
  dispatch('eventClick', {
    ...calendarEvent,
    start: new Date(calendarEvent.start),
    end: calendarEvent.end ? new Date(calendarEvent.end) : undefined,
  });
}
function buildDayCell(date: Date, inCurrentMonth: boolean): CalendarDayCell {
  const normalizedDate = startOfDay(date);
  const today = temporal.today();
  return {
    date: normalizedDate,
    inCurrentMonth,
    isToday: sameDay(normalizedDate, today),
    isSelected: sameDay(normalizedDate, appliedDate.value),
    events: eventsByDate.value.get(localDateKey(normalizedDate))?.slice() ?? [],
  };
}
function monthVisibleEventLimit(eventCount: number): number {
  const limit = props.maxVisibleEvents;
  if (eventCount <= limit || limit <= 1) {
    return limit;
  }

  return limit - 1;
}
function coerceDate(value: Date | string): Date {
  const dateOnly = typeof value === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
  const candidate =
    value instanceof Date
      ? value
      : dateOnly
        ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
        : new Date(value);
  return Number.isNaN(candidate.getTime()) ? temporal.today() : startOfDay(candidate);
}
function coerceEventDate(value: Date | string): Date {
  const candidate = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  return Number.isNaN(candidate.getTime()) ? temporal.now() : candidate;
}
function eventDateKey(date: Date): string {
  const parts = eventDateKeyFormatter.formatToParts(date);
  const value = (type: 'year' | 'month' | 'day') =>
    parts.find((part) => part.type === type)?.value ?? '';
  return `${value('year')}-${value('month')}-${value('day')}`;
}
function eventCalendarDate(date: Date): Date {
  const [year, month, day] = eventDateKey(date).split('-').map(Number);
  return new Date(year, month - 1, day);
}
function revealAgenda(): void {
  queueMicrotask(() => {
    const target = agenda.value;
    target?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    target?.focus({ preventScroll: true });
  });
}
function localDateKey(date: Date): string {
  return [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}
defineExpose({
  resolvedLabels,
  normalizedEvents,
  weekdays,
  monthDays,
  weekDays,
  selectedDay,
  selectedDayEvents,
  selectedAgendaLabel,
  currentLabel,
  prev,
  next,
  today,
  selectDate,
  visibleEvents,
  monthVisibleEvents,
  formatEventMeta,
  eventTooltip,
  formatWeekDate,
  formatDayAriaLabel,
  onDaySpace,
  onDayKeydown,
  onEventClick,
});
</script>
<template>
  <neu-calendar
    ><div
      class="neu-calendar"
      :class="{ 'neu-calendar--month': view === 'month', 'neu-calendar--week': view === 'week' }"
      ><template v-if="showHeader"
        ><header class="neu-calendar__header"
          ><div
            ><h3 class="neu-calendar__title">{{ currentLabel }}</h3></div
          ><div class="neu-calendar__nav"
            ><button
              type="button"
              class="neu-calendar__nav-btn"
              :aria-label="resolvedLabels.previousButtonAriaLabel"
              @click="prev()"
              ><svg
                width="1em"
                height="1em"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
                focusable="false"
              >
                <path d="m15 18-6-6 6-6" /></svg></button
            ><button type="button" class="neu-calendar__today" @click="today()"
              >{{ ' ' }}{{ resolvedLabels.todayButton }}{{ ' ' }}</button
            ><button
              type="button"
              class="neu-calendar__nav-btn"
              :aria-label="resolvedLabels.nextButtonAriaLabel"
              @click="next()"
              ><svg
                width="1em"
                height="1em"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
                focusable="false"
              >
                <path d="m9 18 6-6-6-6" /></svg></button></div></header></template
      ><div class="neu-calendar__viewport"
        ><div class="neu-calendar__weekdays"
          ><template v-for="(weekday, $index) in weekdays" :key="$index"
            ><div class="neu-calendar__weekday">{{ weekday }}</div></template
          ></div
        ><template v-if="view === 'month'"
          ><div class="neu-calendar__month-grid"
            ><template v-for="day in monthDays" :key="day.date.toISOString()"
              ><article
                class="neu-calendar__day"
                :aria-label="formatDayAriaLabel(day)"
                :class="{
                  'neu-calendar__day--outside': !day.inCurrentMonth,
                  'neu-calendar__day--today': day.isToday,
                  'neu-calendar__day--selected': day.isSelected,
                }"
                ><div class="neu-calendar__day-top"
                  ><button
                    type="button"
                    class="neu-calendar__day-select"
                    :aria-label="formatDayAriaLabel(day)"
                    :aria-pressed="day.isSelected"
                    :aria-current="day.isToday ? 'date' : undefined"
                    @click="openDay(day.date)"
                    ><span class="neu-calendar__day-number">{{ day.date.getDate() }}</span
                    ><template v-if="day.events.length > 0"
                      ><span class="neu-calendar__day-count">{{ day.events.length }}</span></template
                    ></button
                  ></div
                ><div class="neu-calendar__event-list"
                  ><template v-for="event in monthVisibleEvents(day.events)" :key="event.id"
                    ><button
                      type="button"
                      :class="
                        'neu-calendar__event neu-calendar__event--compact neu-calendar__event--' +
                        (event.tone || 'brand')
                      "
                      :title="eventTooltip(event)"
                      :aria-label="eventTooltip(event)"
                      @click="onEventClick($event, event)"
                      ><template v-if="$slots.event"
                        ><slot name="event" v-bind="{ $implicit: event, view: 'month' }" /></template
                      ><template v-else
                        ><span class="neu-calendar__event-title">{{ event.title }}</span
                        ><span class="neu-calendar__event-meta">{{
                          formatEventMeta(event)
                        }}</span></template
                      ></button
                    ></template
                  ><template v-if="day.events.length > monthVisibleEvents(day.events).length"
                    ><button
                      type="button"
                      class="neu-calendar__more neu-calendar__more--summary"
                      :aria-label="
                        resolvedLabels.moreEvents(
                          day.events.length - monthVisibleEvents(day.events).length,
                        )
                      "
                      @click="openDay(day.date)"
                      >{{ ' '
                      }}{{
                        resolvedLabels.moreEvents(
                          day.events.length - monthVisibleEvents(day.events).length,
                        )
                      }}{{ ' ' }}</button
                    ></template
                  ></div
                ></article
              ></template
            ></div
          ></template
        ><template v-else
          ><div class="neu-calendar__week-grid"
            ><template v-for="day in weekDays" :key="day.date.toISOString()"
              ><article
                class="neu-calendar__week-day"
                :aria-label="formatDayAriaLabel(day)"
                :class="{
                  'neu-calendar__day--today': day.isToday,
                  'neu-calendar__day--selected': day.isSelected,
                }"
                ><button
                  type="button"
                  class="neu-calendar__week-head neu-calendar__day-select"
                  :aria-label="formatDayAriaLabel(day)"
                  :aria-pressed="day.isSelected"
                  :aria-current="day.isToday ? 'date' : undefined"
                  @click="openDay(day.date)"
                  ><span class="neu-calendar__day-number">{{ day.date.getDate() }}</span
                  ><span class="neu-calendar__week-date">{{ formatWeekDate(day.date) }}</span></button
                ><div class="neu-calendar__week-events"
                  ><template v-if="day.events.length === 0"
                    ><p class="neu-calendar__empty">{{ resolvedLabels.noEvents }}</p></template
                  ><template v-for="event in visibleEvents(day.events)" :key="event.id"
                    ><button
                      type="button"
                      :class="'neu-calendar__event neu-calendar__event--' + (event.tone || 'brand')"
                      :title="eventTooltip(event)"
                      :aria-label="eventTooltip(event)"
                      @click="onEventClick($event, event)"
                      ><template v-if="$slots.event"
                        ><slot name="event" v-bind="{ $implicit: event, view: 'week' }" /></template
                      ><template v-else
                        ><span class="neu-calendar__event-title">{{ event.title }}</span
                        ><span class="neu-calendar__event-meta">{{
                          formatEventMeta(event)
                        }}</span></template
                      ></button
                    ></template
                  ><template v-if="day.events.length > maxVisibleEvents"
                    ><button
                      type="button"
                      class="neu-calendar__more neu-calendar__more--summary"
                      @click="openDay(day.date)"
                      >{{ ' ' }}{{ resolvedLabels.moreEvents(day.events.length - maxVisibleEvents)
                      }}{{ ' ' }}</button
                    ></template
                  ></div
                ></article
              ></template
            ></div
          ></template
        ></div
      ><section class="neu-calendar__agenda" aria-live="polite" tabindex="-1" ref="agenda"
        ><div class="neu-calendar__agenda-header"
          ><h4 class="neu-calendar__agenda-title">{{ selectedAgendaLabel }}</h4
          ><span class="neu-calendar__agenda-count">{{
            resolvedLabels.eventCount(selectedDayEvents.length)
          }}</span></div
        ><template v-if="selectedDayEvents.length === 0"
          ><p class="neu-calendar__agenda-empty">{{ resolvedLabels.noEvents }}</p></template
        ><template v-else
          ><div class="neu-calendar__agenda-list"
            ><template v-for="event in selectedDayEvents" :key="event.id"
              ><button
                type="button"
                :class="
                  'neu-calendar__agenda-event neu-calendar__event neu-calendar__event--' +
                  (event.tone || 'brand')
                "
                :title="eventTooltip(event)"
                :aria-label="eventTooltip(event)"
                @click="onEventClick($event, event)"
                ><template v-if="$slots.event"
                  ><slot name="event" v-bind="{ $implicit: event, view: 'agenda' }" /></template
                ><template v-else
                  ><span class="neu-calendar__event-title">{{ event.title }}</span
                  ><span class="neu-calendar__event-meta">{{ formatEventMeta(event) }}</span
                  ><template v-if="event.description"
                    ><span class="neu-calendar__event-description">{{
                      event.description
                    }}</span></template
                  ></template
                ></button
              ></template
            ></div
          ></template
        ></section
      ></div
    ></neu-calendar
  >
</template>
<style lang="scss" src="./neu-calendar.component.scss"></style>
