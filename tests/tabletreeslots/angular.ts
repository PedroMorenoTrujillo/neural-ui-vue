import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  NeuTreeTableComponent,
  NeuTreeTableCaptionDirective,
  NeuTreeTableToolbarDirective,
  NeuTreeTableHeaderDirective,
  NeuTreeTableNodeDirective,
  NeuTreeTableCellDirective,
  NeuTreeTableFooterDirective,
  NeuTreeTableSummaryDirective,
  NeuTreeTableEmptyDirective,
  NeuTreeTableLoadingDirective,
  NeuTreeTableErrorDirective,
  NeuTreeTableEditorDirective,
} from '@neural-ui/core/tree-table';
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
window.tree = () => window.fixture.tree;
Component({
  selector: 'main',
  imports: [
    NeuTreeTableComponent,
    NeuTreeTableCaptionDirective,
    NeuTreeTableToolbarDirective,
    NeuTreeTableHeaderDirective,
    NeuTreeTableNodeDirective,
    NeuTreeTableCellDirective,
    NeuTreeTableFooterDirective,
    NeuTreeTableSummaryDirective,
    NeuTreeTableEmptyDirective,
    NeuTreeTableLoadingDirective,
    NeuTreeTableErrorDirective,
    NeuTreeTableEditorDirective,
  ],
  template: `<neu-tree-table #tree [data]="data.resolve(mode()).data" [hierarchy]="data.resolve(mode()).hierarchy" [columns]="data.resolve(mode()).columns" [rowKey]="data.resolve(mode()).rowKey" [hierarchyOptions]="data.resolve(mode()).hierarchyOptions" [selectionOptions]="data.resolve(mode()).selectionOptions" [filterOptions]="data.resolve(mode()).filterOptions" [editingOptions]="data.resolve(mode()).editingOptions" [interactionOptions]="data.resolve(mode()).interactionOptions" [exportOptions]="data.resolve(mode()).exportOptions" [appearance]="data.resolve(mode()).appearance" [layout]="data.resolve(mode()).layout" [query]="query()" [editState]="editState()" [expandedKeys]="expandedKeys()" [selection]="selection()" (queryChange)="events.push($event);query.set($event)" (expandedKeysChange)="events.push($event);expandedKeys.set($event.next)" (selectionChange)="events.push($event);selection.set($event.next)" (rowAction)="events.push($event)" (editStateChange)="events.push($event);editState.set($event.next)" (editCommit)="events.push($event)" (editCancel)="events.push($event)" (dataRequest)="events.push($event)" (rangeChange)="events.push($event)" (featureError)="events.push($event.code)" (exportRequest)="events.push($event)"><ng-template neuTreeTableCaption><strong>Records</strong></ng-template><ng-template neuTreeTableToolbar><em>Actions</em></ng-template><ng-template neuTreeTableHeader="name" let-col="column" let-i="columnIndex"><b>{{i}} {{col.header}}</b></ng-template><ng-template neuTreeTableNode let-row let-depth="depth" let-key="key" let-expanded="expanded" let-toggle="toggleExpansion"><button class="toggle" (click)="toggle()">{{row.name}} {{depth}} {{key}} {{expanded}}</button></ng-template><ng-template neuTreeTableCell="id" let-row let-idx="logicalIndex"><i>{{idx}} {{row.id}}</i></ng-template><ng-template neuTreeTableFooter="id" let-col="column"><span>{{col.id}}</span></ng-template><ng-template neuTreeTableSummary><em>Total</em></ng-template><ng-template neuTreeTableEmpty><i>None</i></ng-template><ng-template neuTreeTableLoading><i>Wait</i></ng-template><ng-template neuTreeTableError let-retry="retry"><button (click)="retry()">Retry</button></ng-template><ng-template neuTreeTableEditor="id" let-value="draftValue" let-update="update" let-commit="commit" let-cancel="cancel"><button class="update" (click)="update(42)">{{value}}</button><button class="ok" (click)="commit()">Done</button><button class="abort" (click)="cancel()">Abort</button></ng-template></neu-tree-table>`,
})(Fixture);
bootstrapApplication(Fixture);
