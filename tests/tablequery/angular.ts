import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuTableComponent } from '@neural-ui/core/table';
import { data } from './cases.ts';

class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  query = signal(data.query);
  answer = signal(null);
  last;
  record(e) {
    this.last = e;
    this.events.push(e);
  }
  set(m) {
    if (['answer', 'respond', 'sorted'].includes(m)) this.answer.set(this.last);
    this.mode.set(m);
  }
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuTableComponent],
  template: `<neu-table [rowKey]="data.key" [columns]="data.columns" [data]="data.response(mode(),query(),data.rows)" [dataMode]="data.remote(mode())?'remote':'client'" [metadata]="data.metadata(mode(),answer())" [paginationOptions]="mode()==='both'?data.dual:data.pages" [filterOptions]="data.filter" [query]="query()" (queryChange)="query.set($event);events.push($event)" (dataRequest)="record($event)"/>`,
})(Fixture);
bootstrapApplication(Fixture);
