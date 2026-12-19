import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuBreadcrumbComponent } from '@neural-ui/core/breadcrumb';
import { NeuDockComponent, NeuDockItemDirective } from '@neural-ui/core/dock';
import { data } from './cases.ts';
import { provideRouter, Router } from '@angular/router';
import { inject } from '@angular/core';
import { provideLocationMocks } from '@angular/common/testing';
class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  router = inject(Router);
  path = Object.assign(window, { path: () => this.router.url });
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuBreadcrumbComponent, NeuDockComponent, NeuDockItemDirective],
  template: `<neu-breadcrumb [items]="mode()==='empty'?[]:data.crumbs" [separator]="mode()?'»':'/'"/>@if(mode()==='slot'){<neu-dock [items]="data.items"><ng-template neuDockItem let-item let-index="index" let-active="active"><strong>{{index}}-{{item.label}}-{{active}}</strong></ng-template></neu-dock>}@else{<neu-dock [position]="mode()==='right'?'right':'bottom'" [direction]="mode()==='rtl'?'rtl':'ltr'" [items]="mode()==='empty'?[]:data.items" (itemClick)="events.push($event.key)" (itemFocus)="events.push('focus')" (itemBlur)="events.push('blur')"/>}`,
})(Fixture);
bootstrapApplication(Fixture, {
  providers: [provideLocationMocks(), provideRouter([{ path: '**', component: Fixture }])],
});
