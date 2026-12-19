import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  NeuCommandPaletteComponent,
  NeuCommandPaletteItemDirective,
} from '@neural-ui/core/command-palette';
import { data } from './cases.ts';

import { provideRouter, Router } from '@angular/router';
import { inject } from '@angular/core';
import { provideLocationMocks } from '@angular/common/testing';
class Fixture {
  router = inject(Router);
  path = Object.assign(window, { path: () => this.router.url });
  events: unknown[] = [];
  mode = signal('');
  data = data;

  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuCommandPaletteComponent, NeuCommandPaletteItemDirective],
  template: `@if(mode()==='slot'){<button id="open" (click)="palette.open()">Open</button><input id="editable" aria-label="External"/><neu-command-palette #palette [commands]="data" (commandAction)="events.push($event.id)"><ng-template neuCommandPaletteItem let-item let-index="index"><b>{{index}}-{{item.label}}</b></ng-template></neu-command-palette>}@else{<button id="open" (click)="palette.open()">Open</button><input id="editable" aria-label="External"/><neu-command-palette #palette [commands]="mode()==='empty'?[]:data" (commandAction)="events.push($event.id)"/>}`,
})(Fixture);
bootstrapApplication(Fixture, {
  providers: [provideLocationMocks(), provideRouter([{ path: '**', component: Fixture }])],
});
