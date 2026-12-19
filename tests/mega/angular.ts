import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  NeuMegaMenuComponent,
  NeuMegaMenuItemDirective,
  NeuMegaMenuStartDirective,
  NeuMegaMenuEndDirective,
} from '@neural-ui/core/mega-menu';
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
  imports: [
    NeuMegaMenuComponent,
    NeuMegaMenuItemDirective,
    NeuMegaMenuStartDirective,
    NeuMegaMenuEndDirective,
  ],
  template: `@if(mode()==='custom'){<neu-mega-menu [items]="data" [breakpoint]="'540px'" (mobileActiveChange)="events.push($event)"><ng-template neuMegaMenuItem let-item let-level="level"><b>{{level}} {{item.label}}</b></ng-template><ng-template neuMegaMenuStart><b>Start</b></ng-template><ng-template neuMegaMenuEnd><i>End</i></ng-template></neu-mega-menu>}@else{<neu-mega-menu [items]="data" [orientation]="mode()==='vertical'?'vertical':'horizontal'" [direction]="mode()==='rtl'?'rtl':'ltr'" [disabled]="mode()==='disabled'" [breakpoint]="'540px'" (itemClick)="events.push($event.key)"/>}`,
})(Fixture);
bootstrapApplication(Fixture, {
  providers: [provideLocationMocks(), provideRouter([{ path: '**', component: Fixture }])],
});
