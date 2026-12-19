import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuColorPickerComponent } from '@neural-ui/core/color-picker';
import { data } from './cases.ts';

class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  value = signal(data);
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuColorPickerComponent],
  template: `<neu-color-picker #picker [mode]="mode()==='channels'?'rgb':'hex'" [value]="value()" [showChannels]="mode()==='channels'" [showAlpha]="mode()==='channels'" [invalid]="mode()==='invalid'" [disabled]="mode()==='disabled'" [readonly]="mode()==='read'" (valueChange)="events.push(['value',$event]);value.set($event)" (opened)="events.push('open')" (closed)="events.push('close')" (valueCommitted)="events.push(['commit',$event])" (touch)="events.push('touch')"/><button (click)="picker.reset()">Reset</button>`,
})(Fixture);
bootstrapApplication(Fixture);
