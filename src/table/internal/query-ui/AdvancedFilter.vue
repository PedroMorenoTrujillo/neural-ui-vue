<script setup lang="ts" generic="T extends object, F extends string">
import { shallowRef, computed, onMounted, ref } from 'vue';
import NeuSelect from '../../../select/SelectControl.vue';
import NeuInput from '../../../input/InputControl.vue';
import NeuButton from '../../../button/ButtonControl.vue';
import type {
  NeuFilterExpression,
  NeuFilterOperator,
  NeuTableColumn,
  NeuTableLabels,
  NeuTableMessage,
} from '../../public/neu-table.types';
import { tableMessage } from '../semantics/neu-table-labels';
import {
  appendNeuTableFilterCondition,
  isNeuTableFilterRule,
  neuTableFilterValueFromText,
  type NeuTableFilterRule,
} from './neu-table-query-transitions';
const props = withDefaults(
  defineProps<{
    messages?: NeuTableLabels['messages'];
    columns: readonly NeuTableColumn<T, F>[];
    filters: NeuFilterExpression<F> | null;
    applyFilters: (filters: NeuFilterExpression<F>) => void;
    close: () => void;
  }>(),
  {},
);
const text = (key: NeuTableMessage) => tableMessage(props.messages, key);
const filterableColumns = computed(() => props.columns.filter((column) => column.filter !== undefined));
const fieldOptions = computed(() =>
  filterableColumns.value.map((column) => ({
    value: column.filter!.field,
    label: column.header,
  })),
);
const ruleOptions = computed(() =>
  rules.value.map((rule) => ({
    value: rule,
    label: text(rule),
  })),
);
const operators = computed(() => [
  { value: 'and', label: text('and') },
  { value: 'or', label: text('or') },
]);
const draftField = shallowRef<F | null>(null);
const draftRule = shallowRef<NeuTableFilterRule | null>(null);
const value = shallowRef('');
const draftOperator = shallowRef<NeuFilterOperator>('and');
const selectedColumn = computed(() => {
  const field = draftField.value;
  return (
    filterableColumns.value.find((column) => column.filter?.field === field) ??
    filterableColumns.value[0] ??
    null
  );
});
const selectedField = computed(() => selectedColumn.value?.filter?.field ?? null);
const rules = computed<readonly NeuTableFilterRule[]>(() => {
  const rules = selectedColumn.value?.filter?.rules.filter(isNeuTableFilterRule) ?? [];
  return rules.length > 0 ? rules : ['equals'];
});
const activeRule = computed(() => {
  const rule = draftRule.value;
  if (rule !== null && rules.value.includes(rule)) return rule;
  const preferred = selectedColumn.value?.filter?.defaultRule;
  return preferred !== undefined && isNeuTableFilterRule(preferred) ? preferred : rules.value[0]!;
});
const needsValue = computed(
  () => !['isNull', 'isNotNull', 'isEmpty', 'isNotEmpty'].includes(activeRule.value),
);
const setField = (field: unknown) => {
  const column = filterableColumns.value.find((candidate) => candidate.filter?.field === field);
  if (!column?.filter) return;
  draftField.value = column.filter.field;
  const rule = column.filter.defaultRule;
  draftRule.value = rule !== undefined && isNeuTableFilterRule(rule) ? rule : 'equals';
};
const setRule = (rule: unknown) => {
  if (typeof rule === 'string' && isNeuTableFilterRule(rule)) draftRule.value = rule;
};
const setOperator = (operator: unknown) => {
  if (operator === 'and' || operator === 'or') draftOperator.value = operator;
};
const cancel = () => props.close();
const apply = () => {
  const column = selectedColumn.value;
  if (column?.filter === undefined) return;
  const rule = activeRule.value;
  props.applyFilters(
    appendNeuTableFilterCondition(
      props.filters,
      {
        kind: 'condition',
        field: column.filter.field,
        rule,
        value: neuTableFilterValueFromText(rule, value.value),
      },
      draftOperator.value,
    ),
  );
  props.close();
};
const fieldSelector = ref<{ focus: () => void }>();
onMounted(() => fieldSelector.value?.focus());
</script>
<template>
  <neu-table-advanced-filter-builder
    ><section
      class="neu-table2__filter-builder"
      role="dialog"
      aria-modal="false"
      :aria-label="text('advancedFilters')"
      @keydown.esc="!$event.defaultPrevented && cancel()"
      ><NeuSelect
        :label="text('field')"
        :floatingLabel="true"
        :fluid="true"
        :options="fieldOptions"
        :clearable="false"
        :value="selectedField"
        @update:value="setField($event)"
        ref="fieldSelector"
      /><NeuSelect
        :label="text('rule')"
        :floatingLabel="true"
        :fluid="true"
        :options="ruleOptions"
        :clearable="false"
        :value="activeRule"
        @update:value="setRule($event)"
      /><template v-if="needsValue"
        ><NeuInput :label="text('value')" :value="value" @update:value="value = $event" /></template
      ><NeuSelect
        :label="text('join')"
        :floatingLabel="true"
        :fluid="true"
        :options="operators"
        :clearable="false"
        :value="draftOperator"
        @update:value="setOperator($event)"
      /><div class="neu-table2__filter-actions"
        ><NeuButton type="button" size="sm" v-bind="{ '^size': 'sm' }" @click="apply()">{{
          text('applyAdvancedFilter')
        }}</NeuButton
        ><NeuButton
          type="button"
          size="sm"
          variant="outline"
          v-bind="{ '^size': 'sm', '^variant': 'outline' }"
          @click="cancel()"
          >{{ text('cancelAdvancedFilter') }}</NeuButton
        ></div
      ></section
    ></neu-table-advanced-filter-builder
  >
</template>
<style scoped src="./table-advanced-filter-builder.css"></style>
