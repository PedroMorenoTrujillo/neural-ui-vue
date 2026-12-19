import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuCalendarComponent, NeuCalendarEventDirective } from '@neural-ui/core/calendar';
import { data } from './cases.ts';
import { NEURAL_NOW, NEURAL_TIME_ZONE } from '@neural-ui/core/foundation';
class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  date = signal('2024-02-29');
  set(d) {
    this.events.push(d);
    if (this.mode() !== 'blocked') this.date.set(d);
  }
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuCalendarComponent, NeuCalendarEventDirective],
  template: `@if(mode()==='slot'||mode()==='custom-week'){<neu-calendar [events]="data.events" [selectedDate]="date()" [view]="mode()==='slot'?'month':'week'" (eventClick)="events.push($event)"><ng-template neuCalendarEvent let-e let-v="view"><b>{{v}}-{{e.title}}</b></ng-template></neu-calendar>}@else{<neu-calendar [view]="mode()==='week'?'week':'month'" [events]="data.events" [selectedDate]="mode()==='invalid'?'bad':date()" [maxVisibleEvents]="2" [firstDayOfWeek]="mode()==='sun'?0:1" [locale]="mode()==='sun'?'es-ES':'en-US'" [labels]="mode()==='sun'?data.labels:{}" [showHeader]="mode()!=='hidden'" (selectedDateChange)="set($event)" (eventClick)="events.push($event)"/>}`,
})(Fixture);
bootstrapApplication(Fixture, {
  providers: [
    { provide: NEURAL_NOW, useValue: () => new Date(2024, 1, 29, 12) },
    { provide: NEURAL_TIME_ZONE, useValue: 'Europe/Madrid' },
  ],
});
