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
  ngAfterViewInit() {
    window.output = (format, scope) => data.output(this.grid, format, scope);
  }
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
ViewChild('grid')(Fixture.prototype, 'grid');
Component({
  selector: 'main',
  imports: [NeuTableComponent],
  template: `<neu-table #grid [rowKey]="data.key" [columns]="data.columns" [data]="mode()==='refresh'?data.copy:data.rows" [dataMode]="mode()==='remote'?'remote':'client'" [query]="data.query" [editingOptions]="data.editing" [paginationOptions]="data.pages" [selection]="data.selection" (pasteResult)="events.push($event)" (exportRequest)="events.push($event)" (featureError)="events.push($event)"/>`,
})(Fixture);
bootstrapApplication(Fixture);
