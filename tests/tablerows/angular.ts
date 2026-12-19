import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  NeuTableComponent,
  NeuTableRowDetailDirective,
  NeuTableCaptionDirective,
  NeuTableToolbarDirective,
  NeuTablePaginatorDirective,
} from '@neural-ui/core/table';
import { data } from './cases.ts';

class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  selection = signal({ kind: 'keys', keys: [] });
  expanded = signal([]);
  save(e) {
    this.events.push(e);
    if (this.mode() !== 'reject') this.selection.set(e.next);
  }
  expand(e) {
    this.events.push(e);
    this.expanded.set(e.next);
  }
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [
    NeuTableComponent,
    NeuTableRowDetailDirective,
    NeuTableCaptionDirective,
    NeuTableToolbarDirective,
    NeuTablePaginatorDirective,
  ],
  template: `<neu-table [rowKey]="data.key" [columns]="data.columns" [data]="data.rows" [selectionOptions]="mode()==='single'?data.single:data.multi" [selection]="selection()" (selectionChange)="save($event)" [appearance]="data.appearance" [rowOptions]="data.rowOptions" [expandedKeys]="expanded()" [expansionOptions]="data.expand" (expandedKeysChange)="expand($event)" (rowAction)="events.push($event)" (rowReorder)="events.push($event)" [paginationOptions]="data.pages"><ng-template neuTableCaption>Ciudades</ng-template><ng-template neuTableToolbar><b>Top</b></ng-template><ng-template neuTableRowDetail let-r let-i="index" let-s="selected"><b>{{i}} {{r.city}} {{s}}</b></ng-template><ng-template neuTablePaginator let-p="humanPage"><span>{{p}}</span></ng-template></neu-table>`,
})(Fixture);
bootstrapApplication(Fixture);
