<script setup lang="ts">
import { ref } from 'vue';
import { NeuButton, NeuSelect, NeuTable, type NeuTableQuery } from '@neural-ui/vue';
import '@neural-ui/vue/style.css';

const rows = [
  { id: 1, city: 'Madrid' },
  { id: 2, city: 'Lugo' },
];
const options = rows.map(({ id, city }) => ({ value: id, label: city }));
const selected = ref<readonly number[] | null>([]);
const columns = [{ id: 'city', field: 'city', header: 'Ciudad', sort: { field: 'city' } }] as const;
const key = (row: (typeof rows)[number]) => row.id;
const query = ref<NeuTableQuery<'city'>>({
  page: 0, pageSize: 10, sort: [], filters: null, search: ''
});
</script>

<template>
  <NeuButton type="reset">Reset</NeuButton>
  <NeuButton type="submit">Save</NeuButton>
  <NeuSelect v-model:value="selected" mode="multiple" :options="options" name="city" label="Ciudad" />
  <NeuTable :data="rows" :columns="columns" :row-key="key" :query="query" @query-change="query = $event">
    <template #groupHeader="{ id, level, value, rows: members, expanded }">
      <strong :title="id.toUpperCase() + level.toFixed() + (expanded ? ' open' : ' closed')">
        {{ value }} · {{ members.length }} · {{ members[0]?.city }}
      </strong>
    </template>
    <template #cell-city="{ row }">{{ row.city }}</template>
  </NeuTable>
</template>
