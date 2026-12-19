import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuSelectComponent } from '@neural-ui/core/select';
import { NeuTableComponent } from '@neural-ui/core/table';
import * as cases from './cases';

class Fixture {
  editing = signal(false);
  options = signal(cases.editing);
  rows = signal(cases.rows);
  editState = signal({ kind: 'none' });
  commit(e) {
    this.record(e);
    this.rows.set(cases.apply(this.rows(), e));
  }
  dataMode = signal('client');
  query = signal(cases.query);
  fixture = cases;
  constructor() {
    Object.assign(window, {
      edit: (enabled = true, activation = 'click') => {
        this.options.set({ ...cases.editing, activation });
        this.editing.set(enabled);
        this.rows.set(cases.rows);
      },
      remote: () => {
        this.dataMode.set('remote');
        this.query.set(cases.query);
      },
      page: (page: number) => this.query.update((q) => ({ ...q, page })),
      search: (search: string) =>
        this.query.update((q) => ({
          ...q,
          filters: { kind: 'condition', field: 'city', rule: 'contains', value: search },
        })),
      events: [],
    });
  }
  record(event: unknown) {
    (window as any).events.push(event);
  }
  value = signal([1]);
  selection = signal(cases.selection);
}
Component({
  selector: 'main',
  imports: [NeuTableComponent, NeuSelectComponent],
  template: `
    <form><neu-select #select (optionActivated)="record([$event.value,$event.source])" [mode]="'multiple'" [name]="'city'" [label]="'Ciudad'"
      [options]="fixture.options" [(value)]="value" /></form><button type="button" (click)="select.reset()">Reset</button>
    <neu-table [dataMode]="dataMode()" (dataRequest)="record($event)" [rowKey]="fixture.rowKey" [data]="rows()" [columns]="editing()?fixture.editableColumns:fixture.columns"
      [editingOptions]="editing()?options():{mode:'none'}" [editState]="editState()"
      (editStateChange)="record($event);editState.set($event.next)" (editCommit)="commit($event)" (editCancel)="record($event)"
      [selectionOptions]="fixture.selectionOptions" [selection]="selection()" (selectionChange)="record($event);selection.set($event.next)" [filterOptions]="fixture.filterOptions" [query]="query()" (queryChange)="record($event);query.set($event)" />
  `,
})(Fixture);
bootstrapApplication(Fixture).catch((e) => {
  throw e;
});
