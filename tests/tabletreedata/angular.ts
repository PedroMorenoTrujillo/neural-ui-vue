import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuTreeTableComponent } from '@neural-ui/core/tree-table';
import { data } from './cases.ts';
import { ViewChild } from '@angular/core';
class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  query = signal(data.query);
  editState = signal({ kind: 'none' });
  expandedKeys = signal([]);
  selection = signal({ kind: 'keys', keys: [] });

  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
ViewChild('tree')(Fixture.prototype, 'tree');
window.page = () => window.fixture.query.update((q) => ({ ...q, page: 1 }));
window.tree = () => window.fixture.tree;
Component({
  selector: 'main',
  imports: [NeuTreeTableComponent],
  template: `<neu-tree-table #tree [data]="data.resolve(mode()).data" [hierarchy]="data.resolve(mode()).hierarchy" [columns]="data.resolve(mode()).columns" [rowKey]="data.resolve(mode()).rowKey" [hierarchyOptions]="data.resolve(mode()).hierarchyOptions" [selectionOptions]="data.resolve(mode()).selectionOptions" [filterOptions]="data.resolve(mode()).filterOptions" [editingOptions]="data.resolve(mode()).editingOptions" [interactionOptions]="data.resolve(mode()).interactionOptions" [exportOptions]="data.resolve(mode()).exportOptions" [layout]="data.resolve(mode()).layout" [appearance]="data.resolve(mode()).appearance" [dataMode]="data.resolve(mode()).dataMode" [virtualizationOptions]="data.resolve(mode()).virtualizationOptions" [query]="query()" [editState]="editState()" [expandedKeys]="expandedKeys()" [selection]="selection()" (queryChange)="events.push($event);query.set($event)" (expandedKeysChange)="events.push($event);expandedKeys.set($event.next)" (selectionChange)="events.push($event);selection.set($event.next)" (rowAction)="events.push($event)" (editStateChange)="events.push($event);editState.set($event.next)" (editCommit)="events.push($event)" (editCancel)="events.push($event)" (dataRequest)="events.push($event)" (rangeChange)="events.push($event)" (featureError)="events.push($event.code)" (exportRequest)="events.push($event)"></neu-tree-table>`,
})(Fixture);
bootstrapApplication(Fixture);
