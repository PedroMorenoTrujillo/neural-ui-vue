import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuTieredMenuComponent, NeuMenuItemDirective } from '@neural-ui/core/menu';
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
  imports: [NeuTieredMenuComponent, NeuMenuItemDirective],
  template: `@if(mode()==='slot'){<neu-tiered-menu dir="rtl" [items]="data" (expandedKeysChange)="events.push($event)"><ng-template neuMenuItem let-item><b>{{item.label}}</b></ng-template></neu-tiered-menu>}@else{<neu-tiered-menu [items]="data" [expandedKeys]="mode()==='locked'?[]:undefined" (expandedKeysChange)="events.push($event)" (itemClick)="events.push($event.key)"/>}`,
})(Fixture);
bootstrapApplication(Fixture);
