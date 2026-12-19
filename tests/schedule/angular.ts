import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuSchedulerComponent, NeuSchedulerItemDirective } from '@neural-ui/core/scheduler';
import { data } from './cases.ts';
import { NEURAL_NOW } from '@neural-ui/core/foundation';
class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  date = signal('2024-03-31');
  view = signal('week');
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuSchedulerComponent, NeuSchedulerItemDirective],
  template: `@if(mode()==='custom'){<neu-scheduler [date]="date()" [events]="data.items" [view]="view()" [timeZone]="'Europe/Madrid'"><ng-template neuSchedulerItem let-item><button (click)="item.edit($event)">{{item.event.title}} custom</button></ng-template></neu-scheduler>}@else{<neu-scheduler [date]="date()" [events]="data.items" [series]="data.series" [view]="view()" [readonly]="mode()==='locked'" [timeZone]="mode()==='invalid'?'unknown':'Europe/Madrid'" (viewChange)="view.set($event);events.push($event)" (dateChange)="date.set($event);events.push($event)" (eventChange)="events.push($event)" (seriesChange)="events.push($event)"/>}`,
})(Fixture);
bootstrapApplication(Fixture, {
  providers: [{ provide: NEURAL_NOW, useValue: () => new Date(2024, 1, 14, 12) }],
});
