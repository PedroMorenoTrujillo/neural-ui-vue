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
  layout = signal({ order: [], hidden: [], widths: {}, pinnedStart: [], pinnedEnd: [] });

  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
ViewChild('table')(Fixture.prototype, 'table');
window.table = () => window.fixture.table;
Component({
  selector: 'main',
  imports: [NeuTableComponent],
  template: `<neu-table #table [columns]="data.resolve(mode()).columns" [data]="data.resolve(mode()).data" [rowKey]="data.resolve(mode()).rowKey" [columnOptions]="data.resolve(mode()).columnOptions" [layout]="layout()" (layoutChange)="events.push($event);layout.set($event.next)"></neu-table>`,
})(Fixture);
bootstrapApplication(Fixture);
