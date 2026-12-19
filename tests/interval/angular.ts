import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuDateTimeRangeInputComponent } from '@neural-ui/core/date-input';
import { data } from './cases.ts';
import { NEURAL_NOW } from '@neural-ui/core/foundation';
class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  rangeValue = signal(data);
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuDateTimeRangeInputComponent],
  template: `<neu-date-time-range-input #range [value]="rangeValue()" [earliest]="'2024-02-01T10:00'" [latest]="'2024-02-29T23:59'" [step]="15" [required]="true" [pending]="mode()==='small'" [readonly]="mode()==='readonly'" [disabled]="mode()==='disabled'" [invalid]="mode()==='error'" [errorMessage]="mode()==='error'?'Unavailable':''" [locale]="mode()==='spanish'?'es-ES':'en-US'" (valueChange)="events.push($event);rangeValue.set($event)" (touch)="events.push('touch')"/><button (click)="range.focus()">Focus</button><button (click)="range.reset()">Reset</button>`,
})(Fixture);
bootstrapApplication(Fixture, {
  providers: [{ provide: NEURAL_NOW, useValue: () => new Date(2024, 1, 14, 12) }],
});
