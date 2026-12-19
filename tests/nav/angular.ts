import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuNavComponent } from '@neural-ui/core/nav';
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
  imports: [NeuNavComponent],
  template: `<neu-nav [attr.dir]="mode()==='rtl'?'rtl':'ltr'" [items]="data" [collapsed]="mode()==='rtl'?true:mode()==='locked'?false:undefined" [collapsible]="mode()!=='fixed'" (collapsedChange)="events.push($event)"><b neu-nav-brand-icon>N</b><span neu-nav-brand>Neural</span><i neu-nav-footer>Footer</i></neu-nav>`,
})(Fixture);
bootstrapApplication(Fixture, {
  providers: [provideLocationMocks(), provideRouter([{ path: '**', component: Fixture }])],
});
