import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuNumberInputComponent } from '@neural-ui/core/number-input';
import { data } from './cases.ts';

class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  amount = signal(1234.5);
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuNumberInputComponent],
  template: `<form><neu-number-input [name]="'amount'" [label]="'Total'" [value]="amount()" (valueChange)="amount.set($event);events.push($event)" (inputDetail)="events.push($event)" (touch)="events.push('touch')" [layout]="mode()==='lines'?'horizontal':mode()==='tall'?'vertical':'stacked'" [floatingLabel]="true" [min]="-5" [max]="5000" [step]="0.25" [formatOptions]="mode()==='lines'?data.currency:data.decimal" [readonly]="mode()==='read'" [disabled]="mode()==='off'" [required]="true" [invalid]="mode()==='error'" [pending]="mode()==='error'"/><button type="button" (click)="amount.set(null)">Reset</button></form>`,
})(Fixture);
bootstrapApplication(Fixture);
