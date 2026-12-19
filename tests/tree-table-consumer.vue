<script setup lang="ts">
import { NeuTreeTable, type NeuTreeTableColumn } from '@neural-ui/vue';

interface Row { id: string; hours: number }
const columns: NeuTreeTableColumn<Row, 'hours'>[] = [];
const rows: Row[] = [];
const rowKey = (row: Row) => row.id;
</script>

<template>
  <NeuTreeTable :hierarchyOptions="{ treeColumnId: 'hours', indentSize: 20 }" :rowKey="rowKey" :data="rows" :columns="columns">
    <template #node="{ depth, value }">{{ depth }} {{ value.id }}</template>
    <template #cell-hours="{ value }">{{ value.hours }}</template>
    <template #header-hours="{ column }">{{ column.id }}</template>
    <template #footer-hours="{ columnIndex }">{{ columnIndex }}</template>
    <template #editor-hours="{ draftValue, update, commit, cancel }">
      <button @click="update(5)">{{ draftValue }}</button>
      <button @click="commit()">Save</button>
      <button @click="cancel()">Cancel</button>
    </template>
    <template #error="{ retry }"><button @click="retry()">Retry</button></template>
    <template #loading="{ retry }"><button @click="retry()">Reload</button></template>
  </NeuTreeTable>
</template>
