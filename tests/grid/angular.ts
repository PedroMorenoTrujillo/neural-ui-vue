import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuDashboardGridComponent } from '@neural-ui/core/dashboard-grid';
import { data } from './cases.ts';

class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;

  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuDashboardGridComponent],
  template: `<neu-dashboard-grid [tiles]="data" [attr.dir]="mode()==='rtl'?'rtl':'ltr'" [columns]="mode()==='wide'?2:3" (orderChange)="events.push($event)"><strong data-tile-id="a">A</strong><span data-tile-id="c">C</span><span data-tile-id="ignored">Not a tile</span></neu-dashboard-grid>`,
})(Fixture);
bootstrapApplication(Fixture);
