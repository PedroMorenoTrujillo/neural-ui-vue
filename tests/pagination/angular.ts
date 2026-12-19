import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuPaginationComponent } from '@neural-ui/core/pagination';
import { data } from './cases.ts';

import { NEURAL_LOCALE } from '@neural-ui/core/foundation';
class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  current = signal(1);
  size = signal(10);
  go(v) {
    this.events.push(['page', v]);
    if (this.mode() !== 'reject') this.current.set(v);
  }
  resize(v) {
    this.events.push(['size', v]);
    if (this.mode() !== 'reject') this.size.set(v);
  }
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  providers: [{ provide: NEURAL_LOCALE, useValue: 'es' }],
  selector: 'main',
  imports: [NeuPaginationComponent],
  template: `<div [style.height.px]="mode()==='above'?400:0"></div><neu-pagination [page]="current()" [total]="mode()==='none'?0:370" [pageSize]="size()" [maxVisible]="5" [pageSizeOptions]="mode()==='none'?[]:data.sizes" (pageChange)="go($event)" (pageSizeChange)="resize($event)"/>`,
})(Fixture);
bootstrapApplication(Fixture);
