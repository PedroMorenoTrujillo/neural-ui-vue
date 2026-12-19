import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuTourComponent } from '@neural-ui/core/tour';
import { data, extended } from './cases.ts';

class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  extended = extended;
  index = signal(0);
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuTourComponent],
  template: `<button id="first" (click)="index.set(0);mode.set('open')">Start</button><button id="second" style="position:fixed;left:120px;bottom:40px">End</button>@if(mode()==='late'||mode()==='hidden'){<button id="third" [hidden]="mode()==='hidden'">Late</button>}<neu-tour [steps]="mode()==='open'?data:extended" [open]="!!mode()&&mode()!=='closed'" [index]="mode()==='open'?index():2" (indexChange)="index.set($event);events.push($event)" (dismissed)="mode.set('closed');events.push('skip')" (completed)="mode.set('closed');events.push('done')" (targetMissing)="events.push($event)"/>`,
})(Fixture);
bootstrapApplication(Fixture);
