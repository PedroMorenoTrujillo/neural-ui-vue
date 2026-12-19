import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuTableComponent } from '@neural-ui/core/table';
import { data } from './cases.ts';
import { ViewChild } from '@angular/core';
class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  query = signal({ page: 0, pageSize: 25, sort: [], filters: null, search: '' });

  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
ViewChild('table')(Fixture.prototype, 'table');
window.table = () => window.fixture.table;
Component({
  selector: 'main',
  imports: [NeuTableComponent],
  template: `<neu-table #table [columns]="data.resolve(mode()).columns" [data]="data.resolve(mode()).data" [rowKey]="data.resolve(mode()).rowKey" [filterOptions]="data.resolve(mode()).filterOptions" [query]="query()" (queryChange)="events.push($event);query.set($event)"></neu-table>`,
})(Fixture);
bootstrapApplication(Fixture);
