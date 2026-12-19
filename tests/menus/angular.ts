import '@angular/compiler';
import { Component, signal, ViewChild } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  NeuMenuComponent,
  NeuMenuButtonComponent,
  NeuMenubarComponent,
  NeuMenuItemDirective,
} from '@neural-ui/core/menu';
import { data } from './cases.ts';

class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  menu!: NeuMenuComponent;

  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this, activateAt: (i: number) => this.menu.activate(this.data[i]) });
  }
}
ViewChild(NeuMenuComponent)(Fixture.prototype, 'menu');
Component({
  selector: 'main',
  imports: [NeuMenuComponent, NeuMenuButtonComponent, NeuMenubarComponent, NeuMenuItemDirective],
  template: `@if(mode()==='popup'){<neu-menu-button [items]="data" (openChange)="events.push($event)" (itemClick)="events.push($event.key)"/>}@else if(mode()==='bar'){<neu-menubar [items]="data" (itemClick)="events.push($event.key)"/>}@else if(mode()==='barSlot'){<neu-menubar [items]="data"><ng-template neuMenuItem let-item><b>{{item.label}}</b></ng-template></neu-menubar>}@else if(mode()==='slot'){<neu-menu [items]="data"><ng-template neuMenuItem let-item><b>{{item.label}}</b></ng-template></neu-menu>}@else{<neu-menu [items]="data" [expandedKeys]="mode()==='owned'?[]:undefined" (expandedKeysChange)="events.push($event)" (itemClick)="events.push($event.key)"/>}`,
})(Fixture);
bootstrapApplication(Fixture);
