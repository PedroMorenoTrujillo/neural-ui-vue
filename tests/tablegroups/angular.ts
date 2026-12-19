import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  NeuTableComponent,
  NeuTableGroupHeaderDirective,
  NeuTableGroupFooterDirective,
} from '@neural-ui/core/table';
import { data } from './cases.ts';
import { ViewChild } from '@angular/core';
class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  grouping = signal({ by: ['zone'], expandedGroupIds: [] });
  query = signal({ page: 0, pageSize: 25, sort: [], filters: null, search: '' });

  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
ViewChild('table')(Fixture.prototype, 'table');
window.table = () => window.fixture.table;
Component({
  selector: 'main',
  imports: [NeuTableComponent, NeuTableGroupHeaderDirective, NeuTableGroupFooterDirective],
  template: `<neu-table #table [columns]="data.resolve(mode()).columns" [data]="data.resolve(mode()).data" [rowKey]="data.resolve(mode()).rowKey" [groupingOptions]="data.resolve(mode()).groupingOptions" [interactionOptions]="data.resolve(mode()).interactionOptions" [grouping]="grouping()" [query]="query()" (groupingChange)="events.push($event);grouping.set($event.next)" (queryChange)="events.push($event);query.set($event)">@if(mode()==='custom'){<ng-template neuTableGroupHeader let-level="level" let-value="value" let-rows="rows"><strong [attr.data-level]="level" [attr.data-count]="rows.length">Group {{value}}</strong></ng-template><ng-template neuTableGroupFooter let-id="id" let-expanded="expanded"><i>{{id}} {{expanded}}</i></ng-template>}</neu-table>`,
})(Fixture);
bootstrapApplication(Fixture);
