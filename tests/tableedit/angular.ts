import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  NeuTableComponent,
  NeuTableHeaderDirective,
  NeuTableCellDirective,
  NeuTableFooterDirective,
  NeuTableSummaryDirective,
  NeuTableEmptyDirective,
  NeuTableLoadingDirective,
  NeuTableErrorDirective,
  NeuTableEditorDirective,
} from '@neural-ui/core/table';
import { data } from './cases.ts';

class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  edit = signal({ kind: 'none' });
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [
    NeuTableComponent,
    NeuTableHeaderDirective,
    NeuTableCellDirective,
    NeuTableFooterDirective,
    NeuTableSummaryDirective,
    NeuTableEmptyDirective,
    NeuTableLoadingDirective,
    NeuTableErrorDirective,
    NeuTableEditorDirective,
  ],
  template: `<neu-table [rowOptions]="data.rowOptions" [data]="mode()==='empty'?[]:data.rows" [metadata]="data.metadata(mode())" [columns]="data.columns" [rowKey]="data.key" [editingOptions]="data.editing" [editState]="edit()" (editStateChange)="events.push($event);edit.set($event.next)" (editCancel)="events.push($event)" (editCommit)="events.push($event)">
<ng-template neuTableHeader="zone" let-c="column" let-sort="sort"><b>{{c.header}} {{sort.length}}</b></ng-template>
<ng-template neuTableCell="city" let-row let-k="key" let-i="index" let-disabled="disabled"><i>{{k}} {{i}} {{row.city}} {{disabled}}</i></ng-template>
<ng-template neuTableFooter="city" let-c="column"><span>{{c.header}}</span></ng-template>
<ng-template neuTableSummary><em>Total</em></ng-template>
<ng-template neuTableEmpty><b>None</b></ng-template>
<ng-template neuTableLoading let-loading="loading"><b>Wait {{loading}}</b></ng-template>
<ng-template neuTableError let-error="error" let-retry="retry"><button (click)="retry()">{{error}}</button></ng-template>
@if(mode()==='custom'){<ng-template neuTableEditor="city" let-s="valueSignal" let-update="setValue" let-save="commit" let-cancel="cancel"><button class="update" (click)="update('Leon')">{{s()}}</button><button class="ok" (click)="save()">Done</button><button class="abort" (click)="cancel()">Abort</button></ng-template>}
</neu-table>`,
})(Fixture);
bootstrapApplication(Fixture);
