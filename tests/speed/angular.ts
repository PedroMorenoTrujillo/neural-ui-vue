import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  NeuSpeedDialComponent,
  NeuSpeedDialItemDirective,
  NeuSpeedDialTriggerDirective,
} from '@neural-ui/core/speed-dial';
import { data } from './cases.ts';

class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  opened = signal(false);
  change(s) {
    this.events.push(s);
    if (this.mode() === 'controlled') this.opened.set(s);
  }
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuSpeedDialComponent, NeuSpeedDialItemDirective, NeuSpeedDialTriggerDirective],
  template: `<div style="padding:280px 0 0 320px">@if(mode()==='templates'){<neu-speed-dial [items]="data" (openChange)="change($event)" (triggerClick)="events.push('click')" (itemActivate)="events.push($event.item.key)" (opened)="events.push('opened-'+$event.reason)" (closed)="events.push('closed-'+$event.reason)"><ng-template neuSpeedDialTrigger let-open><b>{{open?'X':'+'}}</b></ng-template><ng-template neuSpeedDialItem let-item let-index="index"><b>{{index}}-{{item.label}}</b></ng-template></neu-speed-dial>}@else{<neu-speed-dial [open]="mode()==='controlled'||mode()==='reject'?opened():null" [type]="mode()==='circle'?'circle':mode()==='semi'?'semi-circle':mode()==='quarter'?'quarter-circle':'linear'" [direction]="mode()==='quarter'?'up-right':'up'" [mask]="mode()==='mask'" [disabled]="mode()==='disabled'" [items]="mode()==='empty'?[]:data" (openChange)="change($event)" (triggerClick)="events.push('click')" (itemActivate)="events.push($event.item.key)" (opened)="events.push('opened-'+$event.reason)" (closed)="events.push('closed-'+$event.reason)"/>}</div>`,
})(Fixture);
bootstrapApplication(Fixture);
