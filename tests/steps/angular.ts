import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuStepperComponent } from '@neural-ui/core/stepper';
import { data } from './cases.ts';

class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  active = signal(0);
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuStepperComponent],
  template: `<neu-stepper [steps]="data" [linear]="mode()==='linear'" [activeStep]="active()" (stepChange)="events.push($event);active.set($event)"><strong>Paso {{active()+1}}</strong></neu-stepper>`,
})(Fixture);
bootstrapApplication(Fixture);
