<script setup lang="ts" generic="F extends string">
import { shallowRef, inject, computed, watch, defineComponent, type VNode } from 'vue';
import { NEURAL_LOCALE } from '../foundation/locale';
import NeuButton from '../button/ButtonControl.vue';
import NeuNumberInput from '../number-input/NumberInputControl.vue';
import NeuSelect from '../select/SelectControl.vue';
import NeuInput from '../input/InputControl.vue';
import type { NeuSelectOption } from '../select/neu-select.types';
import type {
  NeuFilterBuilderLabels,
  NeuFilterBuilderField,
  NeuFilterBuilderEditorContext,
} from './types';
import type {
  NeuFilterConstraint,
  NeuFilterExpression,
  NeuFilterGroup,
} from '../table/public/neu-table.types';
const locale = inject(NEURAL_LOCALE, 'en-US');

const en: NeuFilterBuilderLabels = {
  root: 'Filters',
  group: 'Filter group',
  operator: 'Match conditions',
  all: 'All conditions',
  any: 'Any condition',
  field: 'Field',
  rule: 'Comparison',
  value: 'Value',
  addCondition: 'Add condition',
  addGroup: 'Add group',
  remove: 'Remove',
  reset: 'Reset draft',
  apply: 'Apply filters',
  invalidValue: 'Complete the comparison values before applying the filters.',
  rules: {
    equals: 'Equals',
    notEquals: 'Does not equal',
    contains: 'Contains',
    notContains: 'Does not contain',
    startsWith: 'Starts with',
    endsWith: 'Ends with',
    lessThan: 'Less than',
    lessThanOrEqual: 'Less than or equal',
    greaterThan: 'Greater than',
    greaterThanOrEqual: 'Greater than or equal',
    between: 'Between',
    in: 'In list',
    notIn: 'Not in list',
    isNull: 'Is null',
    isNotNull: 'Is not null',
    isEmpty: 'Is empty',
    isNotEmpty: 'Is not empty',
  },
};

const es: NeuFilterBuilderLabels = {
  root: 'Filtros',
  group: 'Grupo de filtros',
  operator: 'Combinar condiciones',
  all: 'Todas las condiciones',
  any: 'Cualquier condición',
  field: 'Campo',
  rule: 'Comparación',
  value: 'Valor',
  addCondition: 'Añadir condición',
  addGroup: 'Añadir grupo',
  remove: 'Quitar',
  reset: 'Restablecer borrador',
  apply: 'Aplicar filtros',
  invalidValue: 'Completa los valores de comparación antes de aplicar los filtros.',
  rules: {
    equals: 'Igual a',
    notEquals: 'Distinto de',
    contains: 'Contiene',
    notContains: 'No contiene',
    startsWith: 'Empieza por',
    endsWith: 'Termina en',
    lessThan: 'Menor que',
    lessThanOrEqual: 'Menor o igual que',
    greaterThan: 'Mayor que',
    greaterThanOrEqual: 'Mayor o igual que',
    between: 'Entre',
    in: 'Está en la lista',
    notIn: 'No está en la lista',
    isNull: 'Es nulo',
    isNotNull: 'No es nulo',
    isEmpty: 'Está vacío',
    isNotEmpty: 'No está vacío',
  },
};

const valueless = new Set<NeuFilterConstraint<string>['rule']>([
  'isNull',
  'isNotNull',
  'isEmpty',
  'isNotEmpty',
]);

type FilterPath = readonly number[];

function asGroup<F extends string>(value: NeuFilterExpression<F> | null): NeuFilterGroup<F> {
  return value?.kind === 'group'
    ? value
    : { kind: 'group', operator: 'and', children: value ? [value] : [] };
}

function editGroup<F extends string>(
  group: NeuFilterGroup<F>,
  path: FilterPath,
  edit: (target: NeuFilterGroup<F>) => NeuFilterGroup<F>,
): NeuFilterGroup<F> {
  if (!path.length) return edit(group);
  const [target, ...rest] = path;
  const child = group.children[target!];
  if (child?.kind !== 'group') return group;
  return {
    ...group,
    children: group.children.map((node, index) =>
      index === target ? editGroup(child, rest, edit) : node,
    ),
  };
}

function prune<F extends string>(group: NeuFilterGroup<F>): NeuFilterGroup<F> {
  return {
    ...group,
    children: group.children.flatMap((child) => {
      if (child.kind === 'condition') return [child] as NeuFilterExpression<F>[];
      const nested = prune(child);
      return nested.children.length ? [nested] : [];
    }),
  };
}
const props = withDefaults(
  defineProps<{
    fields: readonly NeuFilterBuilderField<F>[];
    value?: NeuFilterExpression<F> | null;
    readonly?: boolean;
    commit?: 'explicit' | 'immediate';
    labels?: Partial<NeuFilterBuilderLabels>;
  }>(),
  { value: null, readonly: false, commit: 'explicit', labels: () => ({}) },
);
const dispatch = defineEmits<{ 'update:value': [NeuFilterExpression<F> | null] }>();
const slots = defineSlots<{ editor?: (props: NeuFilterBuilderEditorContext<F>) => VNode[] }>();
const rootPath: FilterPath = [];
let immediateProposal: NeuFilterExpression<F> | null | undefined;
const draft = shallowRef<NeuFilterGroup<F>>(asGroup(props.value));
watch(
  () => props.value,
  (value) => {
    if (value !== immediateProposal) draft.value = asGroup(value);
    immediateProposal = undefined;
  },
  { flush: 'sync' },
);
const invalidDraft = computed(() => hasInvalidCondition(draft.value));
const text = computed(() => {
  const defaults = /^es(?:-|$)/i.test(locale) ? es : en;
  return { ...defaults, ...props.labels };
});
function childPath(path: FilterPath, i: number): FilterPath {
  return [...path, i];
}
function fieldFor(key: F): NeuFilterBuilderField<F> | undefined {
  return props.fields.find((field) => field.field === key);
}
function rulesFor(condition: NeuFilterConstraint<F>): readonly NeuFilterConstraint<F>['rule'][] {
  const configured = fieldFor(condition.field)?.rules ?? ['equals'];
  return configured.includes(condition.rule) ? configured : [...configured, condition.rule];
}
function fieldOptions(key: F): readonly NeuSelectOption<string>[] {
  const options = props.fields.map(({ field, label }) => ({ value: field, label }));
  return fieldFor(key) ? options : [{ value: key, label: key }, ...options];
}
function ruleOptions(condition: NeuFilterConstraint<F>): readonly NeuSelectOption<string>[] {
  return rulesFor(condition).map((rule) => ({ value: rule, label: text.value.rules[rule] }));
}
const operators = computed<readonly NeuSelectOption<string>[]>(() => [
  { value: 'and', label: text.value.all },
  { value: 'or', label: text.value.any },
]);
function valueHint(condition: NeuFilterConstraint<F>): string {
  if (!structured(condition.rule)) return '';
  const spanish = /^es(?:-|$)/i.test(locale);
  return condition.rule === 'between'
    ? spanish
      ? 'Dos límites separados por coma. Ej. 2, 5'
      : 'Two bounds separated by a comma. E.g. 2, 5'
    : spanish
      ? 'Valores separados por coma'
      : 'Comma-separated values';
}
function needsValue(rule: NeuFilterConstraint<F>['rule']): boolean {
  return !valueless.has(rule);
}
function structured(rule: NeuFilterConstraint<F>['rule']): boolean {
  return rule === 'between' || rule === 'in' || rule === 'notIn';
}
function usesNumberEditor(condition: NeuFilterConstraint<F>): boolean {
  return !structured(condition.rule) && fieldFor(condition.field)?.type === 'number';
}
function numericValue(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}
function displayValue(value: unknown): string {
  if (Array.isArray(value)) return value.map(String).join(', ');
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
    ? String(value)
    : '';
}
function editorContext(
  path: FilterPath,
  index: number,
  condition: NeuFilterConstraint<F>,
): NeuFilterBuilderEditorContext<F> {
  return {
    $implicit: condition,
    field: fieldFor(condition.field),
    readonly: props.readonly,
    setValue: (value) => replace(path, index, (current) => ({ ...current, value })),
  };
}
function addCondition(path: FilterPath): void {
  const field = props.fields[0];
  if (!field) return;
  editDraft(path, (group) => ({
    ...group,
    children: [...group.children, defaultCondition(field)],
  }));
}
function addGroup(path: FilterPath): void {
  editDraft(path, (group) => ({
    ...group,
    children: [...group.children, { kind: 'group', operator: 'and', children: [] }],
  }));
}
function remove(path: FilterPath, index: number, event: Event): void {
  const button = event.currentTarget as HTMLButtonElement;
  removeEntry(path, index, button.closest('fieldset'));
}
function removeGroup(path: FilterPath, event: Event): void {
  const button = event.currentTarget as HTMLButtonElement;
  const parent = button.closest('fieldset')?.parentElement?.closest('fieldset') ?? null;
  removeEntry(path.slice(0, -1), path[path.length - 1]!, parent);
}
function removeEntry(path: FilterPath, index: number, parent: HTMLElement | null): void {
  const actions = parent?.querySelector(':scope > .neu-filter-builder__actions');
  actions?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
  editDraft(path, (group) => ({
    ...group,
    children: group.children.filter((_, i) => i !== index),
  }));
}
function setOperator(path: FilterPath, operator: string | null): void {
  if (operator === 'and' || operator === 'or') editDraft(path, (group) => ({ ...group, operator }));
}
function setField(path: FilterPath, index: number, value: string | null): void {
  const field = props.fields.find(({ field }) => field === value);
  if (field) replace(path, index, () => defaultCondition(field));
}
function setRule(
  path: FilterPath,
  index: number,
  condition: NeuFilterConstraint<F>,
  value: string | null,
): void {
  const rule = rulesFor(condition).find((candidate) => candidate === value);
  if (rule) replace(path, index, (current) => ({ ...current, rule, value: initialValue(rule) }));
}
function setInputValue(path: FilterPath, index: number, value: string | number | null): void {
  replace(path, index, (current) => ({ ...current, value }));
}
function reset(): void {
  if (!props.readonly) draft.value = asGroup(props.value);
}
function apply(): void {
  if (props.readonly || invalidDraft.value) return;
  const value = prune(normalized(draft.value));
  const proposal = value.children.length ? value : null;
  if (props.commit === 'immediate') immediateProposal = proposal;
  dispatch('update:value', proposal);
}
function defaultCondition(field: NeuFilterBuilderField<F>): NeuFilterConstraint<F> {
  const rule = field.rules?.[0] ?? 'equals';
  return { kind: 'condition', field: field.field, rule, value: initialValue(rule) };
}
function initialValue(rule: NeuFilterConstraint<F>['rule']): unknown {
  return structured(rule) ? [] : null;
}
function normalized(group: NeuFilterGroup<F>): NeuFilterGroup<F> {
  return {
    ...group,
    children: group.children.map((node) => {
      if (node.kind === 'group') return normalized(node);
      return { ...node, value: normalizedValue(node) };
    }),
  };
}
function normalizedValue(condition: NeuFilterConstraint<F>): unknown {
  if (!structured(condition.rule) || typeof condition.value !== 'string' || slots.editor) {
    return condition.value;
  }
  const values = condition.value
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
  return fieldFor(condition.field)?.type === 'number' ? values.map(Number) : values;
}
function hasInvalidCondition(group: NeuFilterGroup<F>): boolean {
  return group.children.some((node) => {
    if (node.kind === 'group') return hasInvalidCondition(node);
    if (!structured(node.rule)) {
      return (
        props.commit === 'immediate' &&
        needsValue(node.rule) &&
        (node.value == null || (typeof node.value === 'string' && node.value.trim() === ''))
      );
    }
    const value = normalizedValue(node);
    const numeric = fieldFor(node.field)?.type === 'number';
    return (
      !Array.isArray(value) ||
      (node.rule === 'between' ? value.length !== 2 : !value.length) ||
      (numeric && value.some((entry) => typeof entry !== 'number' || !Number.isFinite(entry)))
    );
  });
}
function editDraft(path: FilterPath, edit: (group: NeuFilterGroup<F>) => NeuFilterGroup<F>): void {
  if (props.readonly) return;
  draft.value = editGroup(draft.value, path, edit);
  if (props.commit === 'immediate') apply();
}
function replace(
  path: FilterPath,
  index: number,
  edit: (value: NeuFilterConstraint<F>) => NeuFilterConstraint<F>,
): void {
  editDraft(path, (group) => ({
    ...group,
    children: group.children.map((child, i) =>
      i === index && child.kind === 'condition' ? edit(child) : child,
    ),
  }));
}
// Keep a single recursive slot for nested groups so scoped styles and the editor share one owner.
type GroupProps = { group: NeuFilterGroup<F>; path: FilterPath };
// The initial host binding sets aria-disabled=false. Subsequent validity changes update the attribute directly.
const applyAria = shallowRef<string | undefined>();
watch(
  () => [props.readonly || props.commit !== 'explicit', invalidDraft.value] as const,
  ([hidden, invalid], previous) => {
    if (hidden || !previous || previous[0]) applyAria.value = 'false';
    else if (invalid !== previous[1]) applyAria.value = invalid ? 'true' : undefined;
  },
  { immediate: true },
);
const GroupView = defineComponent({
  setup(_, { slots: views }) {
    const Nested = (props: GroupProps): VNode[] => views.default!({ ...props, Nested });
    return () => Nested({ group: draft.value, path: rootPath });
  },
});
</script>
<template>
  <neu-filter-builder
    ><GroupView v-slot="{ group, path, Nested }"
      ><fieldset v-bind="path.length ? { class: 'neu-filter-builder__nested' } : {}"
        ><legend>{{ path.length ? text.group : text.root }}</legend
        ><div v-bind="path.length ? { class: 'neu-filter-builder__group-header' } : {}"
          ><template v-if="path.length"
            ><span class="neu-filter-builder__group-title" aria-hidden="true">{{
              text.group
            }}</span></template
          ><NeuSelect
            class="neu-filter-builder__operator"
            size="sm"
            :fluid="true"
            :disabled="readonly"
            :label="path.length ? '' : text.operator"
            :ariaLabel="path.length ? text.operator : null"
            :options="operators"
            :value="group.operator"
            @update:value="setOperator(path, $event)"
            v-bind="{ '^size': 'sm' }"
          /><template v-if="path.length && !readonly"
            ><NeuButton
              type="button"
              size="sm"
              tone="neutral"
              variant="ghost"
              :ariaLabel="text.remove + ' ' + text.group + ' ' + (path[path.length - 1] + 1)"
              @click="removeGroup(path, $event)"
              v-bind="{ '^size': 'sm', '^tone': 'neutral', '^variant': 'ghost' }"
              >{{ text.remove }}</NeuButton
            ></template
          ></div
        ><template v-for="(entry, i) in (group as NeuFilterGroup<F>).children" :key="i"
          ><div
            class="neu-filter-builder__entry"
            :class="{ 'neu-filter-builder__entry--group': entry.kind === 'group' }"
            ><template v-if="entry.kind === 'group'"
              ><component :is="Nested" :group="entry" :path="childPath(path, i)" /></template
            ><template v-else
              ><div class="neu-filter-builder__condition"
                ><NeuSelect
                  size="sm"
                  :fluid="true"
                  :disabled="readonly"
                  :label="text.field"
                  :options="fieldOptions(entry.field)"
                  :value="entry.field"
                  @update:value="setField(path, i, $event)"
                  v-bind="{ '^size': 'sm' }" /><NeuSelect
                  size="sm"
                  :fluid="true"
                  :disabled="readonly"
                  :label="text.rule"
                  :options="ruleOptions(entry)"
                  :value="entry.rule"
                  @update:value="setRule(path, i, entry, $event)"
                  v-bind="{ '^size': 'sm' }" /><template v-if="needsValue(entry.rule)"
                  ><template v-if="$slots.editor"
                    ><slot name="editor" v-bind="editorContext(path, i, entry)" /></template
                  ><template v-else-if="usesNumberEditor(entry)"
                    ><NeuNumberInput
                      size="sm"
                      :label="text.value"
                      :value="numericValue(entry.value)"
                      :disabled="readonly"
                      @update:value="setInputValue(path, i, $event)"
                      v-bind="{ '^size': 'sm' }" /></template
                  ><template v-else
                    ><NeuInput
                      size="sm"
                      :floatingLabel="false"
                      :label="text.value"
                      :value="displayValue(entry.value)"
                      :disabled="readonly"
                      :hint="valueHint(entry)"
                      @update:value="setInputValue(path, i, $event)"
                      v-bind="{ '^size': 'sm' }" /></template></template></div></template
            ><template v-if="!readonly && entry.kind === 'condition'"
              ><NeuButton
                type="button"
                size="sm"
                tone="neutral"
                variant="ghost"
                :ariaLabel="text.remove + ' ' + text.field + ' ' + (i + 1)"
                @click="remove(path, i, $event)"
                v-bind="{ '^size': 'sm', '^tone': 'neutral', '^variant': 'ghost' }"
                >{{ text.remove }}</NeuButton
              ></template
            ></div
          ></template
        ><template v-if="!readonly"
          ><div class="neu-filter-builder__actions"
            ><NeuButton
              type="button"
              size="sm"
              tone="neutral"
              variant="outline"
              :disabled="!fields.length"
              @click="addCondition(path)"
              v-bind="{ '^size': 'sm', '^tone': 'neutral', '^variant': 'outline' }"
              >{{ text.addCondition }}</NeuButton
            ><NeuButton
              type="button"
              size="sm"
              tone="neutral"
              variant="ghost"
              @click="addGroup(path)"
              v-bind="{ '^size': 'sm', '^tone': 'neutral', '^variant': 'ghost' }"
              >{{ text.addGroup }}</NeuButton
            ></div
          ></template
        ></fieldset
      ></GroupView
    ><template v-if="!readonly && (commit === 'explicit' || invalidDraft)"
      ><div class="neu-filter-builder__actions neu-filter-builder__footer"
        ><NeuButton
          type="button"
          size="sm"
          tone="neutral"
          variant="outline"
          @click="reset()"
          v-bind="{ '^size': 'sm', '^tone': 'neutral', '^variant': 'outline' }"
          >{{ ' ' }}{{ text.reset }}{{ ' ' }}</NeuButton
        ><template v-if="commit === 'explicit'"
          ><NeuButton
            type="button"
            size="sm"
            :aria-disabled="applyAria"
            @click="apply()"
            v-bind="{ '^size': 'sm' }"
            >{{ text.apply }}</NeuButton
          ></template
        ></div
      ></template
    ><template v-if="!readonly && invalidDraft"
      ><p class="neu-filter-builder__status" role="status">{{ text.invalidValue }}</p></template
    ></neu-filter-builder
  >
</template>
<style scoped src="./filter-builder.css"></style>
