<script setup lang="ts">
import { shallowRef, ref, computed, inject, nextTick } from 'vue';
import { NEURAL_LOCALE } from '../foundation/locale';
import NeuDateInput from '../date-input/DateInputControl.vue';
import { isLocalTime, isLocalDateTime } from '../date-input/neu-date-value';
import NeuButton from '../button/ButtonControl.vue';
import NeuInput from '../input/InputControl.vue';
import NeuSelect from '../select/SelectControl.vue';
import NeuNumberInput from '../number-input/NumberInputControl.vue';
import type { NeuNumberInputFormatOptions } from '../number-input/types';
import type {
  NeuSchedulerEvent,
  NeuSchedulerView,
  NeuSchedulerItemContext,
  NeuSchedulerEventProposal,
} from './types';
import {
  MAX_SERIES_DURATION_MINUTES,
  expandSchedulerSeries,
  type NeuSchedulerSeries,
  type NeuSchedulerSeriesProposal,
  type SchedulerSeriesSlot,
} from './neu-scheduler-series';
import {
  MINUTE,
  addDays,
  civilDate,
  clockFor,
  instantsFor,
  localMinute,
  validCivilMinute,
} from './neu-scheduler-time';
interface Draft {
  readonly id: string | null;
  readonly originalStart: number | null;
  readonly occurrence: (SchedulerSeriesSlot & { readonly event: NeuSchedulerEvent }) | null;
  readonly scope: 'occurrence' | 'series';
  readonly title: string;
  readonly start: string;
  readonly duration: number | null;
}

const LABELS = {
  en: {
    previous: 'Previous',
    next: 'Next',
    day: 'Day',
    week: 'Week',
    add: 'Add appointment',
    empty: 'No appointments',
    edit: 'Edit',
    title: 'Title',
    start: 'Start date and time',
    duration: 'Duration in minutes',
    save: 'Save appointment',
    cancel: 'Close editor',
    gap: 'This time does not exist in the selected time zone.',
    overlap: 'This time occurs twice. Changing the time uses the first occurrence.',
    scope: 'Edit',
    occurrence: 'This appointment',
    series: 'Whole series',
    repeat: 'Weekly series',
    skip: 'Skip this appointment',
    seriesTime: 'Recurring time',
    invalidZone: 'Configure a valid time zone to display appointments.',
  },
  es: {
    previous: 'Anterior',
    next: 'Siguiente',
    day: 'Día',
    week: 'Semana',
    add: 'Añadir cita',
    empty: 'Sin citas',
    edit: 'Editar',
    title: 'Título',
    start: 'Fecha y hora de inicio',
    duration: 'Duración en minutos',
    save: 'Guardar cita',
    cancel: 'Cerrar editor',
    gap: 'Esta hora no existe en la zona horaria seleccionada.',
    overlap: 'Esta hora ocurre dos veces. Si cambias la hora se usa la primera ocurrencia.',
    scope: 'Editar',
    occurrence: 'Esta cita',
    series: 'Toda la serie',
    repeat: 'Serie semanal',
    skip: 'Omitir esta cita',
    seriesTime: 'Hora habitual',
    invalidZone: 'Configura una zona horaria válida para mostrar las citas.',
  },
};

const props = withDefaults(
  defineProps<{
    date: string;
    timeZone?: string;
    view?: NeuSchedulerView;
    events?: readonly NeuSchedulerEvent[];
    series?: readonly NeuSchedulerSeries[];
    readonly?: boolean;
  }>(),
  { timeZone: 'UTC', view: 'week', events: () => [], series: () => [], readonly: false },
);
const dispatch = defineEmits<{
  dateChange: [string];
  viewChange: [NeuSchedulerView];
  eventChange: [NeuSchedulerEventProposal];
  seriesChange: [NeuSchedulerSeriesProposal];
}>();
import { useInitialFormats } from '../foundation/formats';
const format = useInitialFormats();
const locale = inject(NEURAL_LOCALE, 'en-US');
const previousButton = ref<{ $el: HTMLButtonElement }>();
const titleInput = ref<{ focus(): void }>();
const dateControl = ref<{ draftState: string }>();
let sourceElement: HTMLElement | undefined;
const labels = /^es(?:-|$)/i.test(locale) ? LABELS.es : LABELS.en;
const scopeOptions = [
  { value: 'occurrence', label: labels.occurrence },
  { value: 'series', label: labels.series },
];
const durationFormat: NeuNumberInputFormatOptions = {
  locale: locale,
  maximumFractionDigits: 6,
  useGrouping: false,
};
const startTextValid = shallowRef(true);
const durationTextValid = shallowRef(true);
const zoneClock = computed(() => {
  try {
    return clockFor(props.timeZone);
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
});
const editor = shallowRef<Draft | null>(null);
const maxSeriesDuration = MAX_SERIES_DURATION_MINUTES;
const draftZone = computed(() => {
  const form = editor.value;
  return form?.scope === 'series' && form.occurrence ? form.occurrence.series.timeZone : props.timeZone;
});
const instants = computed(() => {
  const draft = editor.value;
  const clock = zoneClock.value;
  return clock && draft?.start && draft.scope === 'occurrence' ? instantsFor(clock, draft.start) : [];
});
const validStart = computed(() => {
  const draft = editor.value;
  return draft?.scope === 'series' ? validCivilMinute(draft.start) : instants.value.length > 0;
});
const startDateTime = computed(() => {
  const start = editor.value?.start;
  return isLocalDateTime(start) ? start : null;
});
const seriesTime = computed(() => {
  const time = editor.value?.start.slice(11);
  return isLocalTime(time) ? time : null;
});
const canSave = computed(() => {
  const draft = editor.value;
  return (
    !!zoneClock.value &&
    !!draft?.title.trim() &&
    startTextValid.value &&
    validStart.value &&
    durationTextValid.value &&
    draft.duration !== null &&
    Number.isFinite(draft.duration) &&
    draft.duration >= 1 &&
    (draft.scope !== 'series' || draft.duration <= MAX_SERIES_DURATION_MINUTES)
  );
});
const days = computed(() => {
  const anchor = props.date;
  const clock = zoneClock.value;
  if (!clock || !civilDate(anchor)) return [];
  const dateLabel = new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone: 'UTC' });
  const timeLabel = new Intl.DateTimeFormat(locale, {
    timeZone: props.timeZone,
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'shortOffset',
  });
  const visibleDays = Array.from({ length: props.view === 'day' ? 1 : 7 }, (_, index) =>
    addDays(anchor, index),
  ).filter(civilDate);
  const lastDay = visibleDays.at(-1) ?? anchor;
  const editable = !props.readonly;
  const events: { event: NeuSchedulerEvent; slot: SchedulerSeriesSlot | null }[] = props.events.map(
    (event) => ({ event, slot: null }),
  );
  for (const series of props.series) {
    events.push(...expandSchedulerSeries(series, anchor, lastDay, clock));
  }
  const entries = events
    .filter(
      ({ event }) =>
        Number.isFinite(event.start) &&
        Number.isFinite(event.end) &&
        Math.abs(event.start) < 8.64e15 &&
        Math.abs(event.end) < 8.64e15 &&
        event.end > event.start,
    )
    .map(({ event, slot }) => ({
      event,
      slot,
      key: (slot ? 'series:' : 'event:') + event.id,
      first: localMinute(clock, event.start).slice(0, 10),
      final: localMinute(clock, event.end - 1).slice(0, 10),
      label: format(['scheduler', locale, props.timeZone, event.start, event.end], () =>
        timeLabel.formatRange(event.start, event.end),
      ),
    }))
    .sort((left, right) => left.event.start - right.event.start);
  return visibleDays.map((date) => ({
    date,
    label: format(['scheduler', locale, date], () => dateLabel.format(Date.parse(date))),
    events: entries
      .filter((entry) => entry.first <= date && entry.final >= date)
      .map((entry) => ({
        ...entry,
        context: {
          $implicit: {
            event: entry.event,
            date,
            timeLabel: entry.label,
            seriesId: entry.slot?.series.id ?? null,
            occurrenceDate: entry.slot?.date ?? null,
            edit: editable
              ? (event: Event) => open(date, entry.event, event.currentTarget, entry.slot)
              : null,
          },
        } satisfies { readonly $implicit: NeuSchedulerItemContext },
      })),
  }));
});
function move(direction: -1 | 1): void {
  const date = props.date;
  if (!civilDate(date)) return;
  const next = addDays(date, direction * (props.view === 'day' ? 1 : 7));
  if (civilDate(next)) dispatch('dateChange', next);
}
function open(
  date: string,
  event: NeuSchedulerEvent | null,
  opener: EventTarget | null,
  occurrence: SchedulerSeriesSlot | null = null,
): void {
  const clock = zoneClock.value;
  if (props.readonly || !clock) return;
  sourceElement = opener instanceof HTMLElement ? opener : undefined;
  startTextValid.value = true;
  durationTextValid.value = true;
  editor.value = {
    id: event?.id ?? null,
    originalStart: event?.start ?? null,
    occurrence: event && occurrence ? { ...occurrence, event } : null,
    scope: 'occurrence',
    title: event?.title ?? '',
    start: event ? localMinute(clock, event.start) : date + 'T09:00',
    duration: event ? (event.end - event.start) / MINUTE : 30,
  };
  nextTick(() => titleInput.value?.focus());
}
function close(): void {
  editor.value = null;
  sourceElement?.focus();
  sourceElement = undefined;
}
function updateDraft<K extends 'title' | 'start' | 'duration'>(key: K, value: Draft[K]): void {
  if (editor.value) editor.value = { ...editor.value, [key]: value };
}
function onEditorEscape(event: Event): void {
  if (!event.defaultPrevented) close();
  else if (event.target instanceof Element && event.target.closest('neu-date-input'))
    startTextValid.value = true;
}
function setScope(value: unknown): void {
  const draft = editor.value;
  const clock = zoneClock.value;
  if (!clock || !draft?.occurrence || (value !== 'occurrence' && value !== 'series')) return;
  const { date, series: openedSeries } = draft.occurrence;
  const series = props.series.find((candidate) => candidate.id === openedSeries.id);
  if (!series) {
    close();
    return;
  }
  const occurrence = { ...draft.occurrence, series };
  startTextValid.value = true;
  durationTextValid.value = true;
  if (value === 'series') {
    editor.value = {
      ...draft,
      occurrence,
      scope: value,
      title: series.title,
      start: series.start,
      duration: series.durationMinutes,
    };
    return;
  }
  const entry = days.value
    .flatMap((day) => day.events)
    .find(({ slot }) => slot?.date === date && slot.series.id === series.id);
  const { title, start, end } = entry?.event ?? draft.occurrence.event;
  editor.value = {
    ...draft,
    occurrence,
    scope: value,
    title,
    start: localMinute(clock, start),
    duration: (end - start) / MINUTE,
  };
}
function setStart(value: unknown): void {
  startTextValid.value = true;
  updateDraft('start', isLocalDateTime(value) ? value.slice(0, 16) : '');
}
function setSeriesTime(time: unknown): void {
  const form = editor.value;
  startTextValid.value = true;
  if (form?.occurrence)
    updateDraft(
      'start',
      isLocalTime(time) ? form.occurrence.series.start.slice(0, 11) + time.slice(0, 5) : '',
    );
}
function setDuration(value: number | null): void {
  durationTextValid.value = true;
  updateDraft('duration', value);
}
function skipOccurrence(): void {
  const form = editor.value;
  if (!form?.occurrence || form.scope !== 'occurrence' || props.readonly) return;
  const { date, series } = form.occurrence;
  const addButton = sourceElement
    ?.closest('.neu-scheduler__day')
    ?.querySelector<HTMLButtonElement>('.neu-scheduler__add');
  editor.value = null;
  sourceElement = undefined;
  dispatch('seriesChange', { kind: 'skip-occurrence', seriesId: series.id, date });
  nextTick(() => (addButton?.isConnected ? addButton : previousButton.value?.$el)?.focus());
}
function save(event: Event): void {
  event.preventDefault();
  const draft = editor.value;
  const clock = zoneClock.value;
  if (!clock || !draft || draft.duration === null || props.readonly || !canSave.value) return;
  if (draft.scope === 'series' && draft.occurrence) {
    dispatch('seriesChange', {
      kind: 'update-series',
      seriesId: draft.occurrence.series.id,
      changes: { title: draft.title.trim(), start: draft.start, durationMinutes: draft.duration },
    });
    return;
  }

  const [first] = instants.value;
  if (first === undefined) return;

  // Preserve the exact original instant when the displayed civil minute was unchanged.
  const existing = draft.originalStart;
  const start = existing !== null && localMinute(clock, existing) === draft.start ? existing : first;
  const end = start + Math.round(draft.duration * MINUTE);
  if (!Number.isSafeInteger(end) || end <= start || end >= 8.64e15) return;
  const details = { title: draft.title.trim(), start, end };
  if (draft.occurrence) {
    const { date, series } = draft.occurrence;
    dispatch('seriesChange', { kind: 'update-occurrence', seriesId: series.id, date, event: details });
    return;
  }
  if (draft.id === null) {
    close();
    dispatch('eventChange', { kind: 'create', event: details });
    return;
  }
  dispatch('eventChange', { kind: 'update', id: draft.id, event: details });
}
</script>
<template>
  <neu-scheduler
    ><div class="neu-scheduler__toolbar"
      ><NeuButton
        size="sm"
        variant="outline"
        type="button"
        @click="move(-1)"
        v-bind="{ '^size': 'sm', '^variant': 'outline' }"
        ref="previousButton"
        >{{ labels.previous }}</NeuButton
      ><NeuButton
        size="sm"
        variant="outline"
        type="button"
        @click="move(1)"
        v-bind="{ '^size': 'sm', '^variant': 'outline' }"
        >{{ labels.next }}</NeuButton
      ><NeuButton
        size="sm"
        variant="outline"
        type="button"
        :aria-pressed="view === 'day'"
        @click="dispatch('viewChange', 'day')"
        v-bind="{ '^size': 'sm', '^variant': 'outline' }"
        >{{ labels.day }}</NeuButton
      ><NeuButton
        size="sm"
        variant="outline"
        type="button"
        :aria-pressed="view === 'week'"
        @click="dispatch('viewChange', 'week')"
        v-bind="{ '^size': 'sm', '^variant': 'outline' }"
        >{{ labels.week }}</NeuButton
      ></div
    ><template v-if="!zoneClock"
      ><div class="neu-scheduler__notice" role="status">{{ labels.invalidZone }}</div></template
    ><template v-else-if="editor"
      ><template v-if="!readonly"
        ><form class="neu-scheduler__editor" @submit="save($event)" @keydown.esc="onEditorEscape($event)"
          ><template v-if="editor.occurrence"
            ><NeuSelect
              :label="labels.scope"
              :floatingLabel="true"
              :options="scopeOptions"
              :value="editor.scope"
              :clearable="false"
              :fluid="true"
              @update:value="setScope($event)" /></template
          ><NeuInput
            :label="labels.title"
            :required="true"
            :value="editor.title"
            @update:value="updateDraft('title', $event)"
            ref="titleInput"
          /><template v-if="editor.scope === 'series'"
            ><NeuDateInput
              mode="time"
              :label="labels.seriesTime"
              :hint="draftZone"
              :floatingLabel="true"
              :required="true"
              :value="seriesTime"
              @update:value="setSeriesTime($event)"
              @input="startTextValid = dateControl?.draftState === 'valid'"
              ref="dateControl"
              v-bind="{ '^mode': 'time' }" /></template
          ><template v-else
            ><NeuDateInput
              mode="datetime"
              :label="labels.start"
              :hint="draftZone"
              :floatingLabel="true"
              :required="true"
              :value="startDateTime"
              @update:value="setStart($event)"
              @input="startTextValid = dateControl?.draftState === 'valid'"
              ref="dateControl"
              v-bind="{ '^mode': 'datetime' }" /></template
          ><NeuNumberInput
            :label="labels.duration"
            :floatingLabel="true"
            :required="true"
            :min="1"
            :max="editor.scope === 'series' ? maxSeriesDuration : undefined"
            :formatOptions="durationFormat"
            :value="editor.duration"
            @update:value="setDuration($event)"
            @inputDetail="durationTextValid = $event.state === 'valid'"
          /><div class="neu-scheduler__actions"
            ><NeuButton size="sm" type="submit" :disabled="!canSave" v-bind="{ '^size': 'sm' }">{{
              labels.save
            }}</NeuButton
            ><NeuButton
              size="sm"
              variant="outline"
              type="button"
              @click="close()"
              v-bind="{ '^size': 'sm', '^variant': 'outline' }"
              >{{ labels.cancel }}</NeuButton
            ><template v-if="editor.occurrence && editor.scope === 'occurrence'"
              ><NeuButton
                size="sm"
                variant="outline"
                type="button"
                @click="skipOccurrence()"
                v-bind="{ '^size': 'sm', '^variant': 'outline' }"
                >{{ labels.skip }}</NeuButton
              ></template
            ></div
          ><template v-if="editor.scope === 'occurrence' && editor.start && instants.length === 0"
            ><div class="neu-scheduler__notice" role="status">{{ labels.gap }}</div></template
          ><template v-else-if="instants.length > 1"
            ><div class="neu-scheduler__notice" role="status">{{ labels.overlap }}</div></template
          ></form
        ></template
      ></template
    ><template v-for="day in days" :key="day.date"
      ><section class="neu-scheduler__day" :aria-label="day.label"
        ><h3>{{ day.label }}</h3
        ><template v-if="!readonly"
          ><NeuButton
            class="neu-scheduler__add"
            size="sm"
            variant="outline"
            type="button"
            @click="open(day.date, null, $event.currentTarget)"
            v-bind="{ '^size': 'sm', '^variant': 'outline' }"
            >{{ ' ' }}{{ labels.add }}{{ ' ' }}</NeuButton
          ></template
        ><template v-if="day.events.length"
          ><ul
            ><template v-for="entry in day.events" :key="entry.key"
              ><li
                ><template v-if="$slots.item"><slot name="item" v-bind="entry.context" /></template
                ><template v-else
                  ><strong>{{ entry.event.title }}</strong
                  >{{ ' ' }}{{ entry.label }}{{ ' '
                  }}<template v-if="entry.slot"
                    ><span>{{ labels.repeat }}</span></template
                  ><template v-if="!readonly"
                    ><NeuButton
                      size="sm"
                      variant="outline"
                      type="button"
                      :ariaLabel="labels.edit + ' ' + entry.event.title"
                      @click="open(day.date, entry.event, $event.currentTarget, entry.slot)"
                      v-bind="{ '^size': 'sm', '^variant': 'outline' }"
                      >{{ ' ' }}{{ labels.edit }}{{ ' ' }}</NeuButton
                    ></template
                  ></template
                ></li
              ></template
            ></ul
          ></template
        ><template v-else
          ><p>{{ labels.empty }}</p></template
        ></section
      ></template
    ></neu-scheduler
  >
</template>
<style scoped src="./scheduler.css"></style>
