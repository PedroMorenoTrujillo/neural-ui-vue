import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuDateInputComponent, NeuDateTimeRangeInputComponent } from '@neural-ui/core/date-input';
import { data } from './cases.ts';
import { NEURAL_NOW } from '@neural-ui/core/foundation';
class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  value = signal('2024-02-14');
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuDateInputComponent, NeuDateTimeRangeInputComponent],
  template: `<form (submit)="$event.preventDefault()"><neu-date-input #picker [label]="'Date'" [hint]="'Select a date'" [name]="'day'" [required]="true" [mode]="data.modes[mode()]||'date'" [presentation]="data.inline.includes(mode())?'inline':'overlay'" [readonly]="mode()==='read'" [disabled]="mode()==='disabled'" [value]="value()" [presets]="data.presets" [disabledDates]="data.disabled" [showWeekNumbers]="mode()==='inline'" [showMonthYearPicker]="mode()==='inline'" [step]="15" [errorMessage]="'Invalid'" (valueChange)="events.push($event);value.set($event)" (opened)="events.push('open')" (closed)="events.push('close')" (cleared)="events.push('clear')" (viewChange)="events.push($event)" (touch)="events.push('touch')"/><button type="button" (click)="picker.reset()">Reset</button></form>`,
})(Fixture);
bootstrapApplication(Fixture, {
  providers: [{ provide: NEURAL_NOW, useValue: () => new Date(2024, 1, 14, 12) }],
});
