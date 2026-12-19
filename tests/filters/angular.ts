import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuFilterBuilderComponent } from '@neural-ui/core/filter-builder';
import { data } from './cases.ts';

class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  value = signal(null);
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuFilterBuilderComponent],
  template: `<ng-template #custom let-setValue="setValue"><button (click)="setValue('picked')">Custom</button></ng-template><neu-filter-builder [fields]="mode()==='none'?[]:data" [readonly]="mode()==='locked'" [commit]="mode()==='immediate'?'immediate':'explicit'" [editor]="mode()==='custom'?custom:null" [value]="value()" (valueChange)="events.push($event);value.set($event)"/>`,
})(Fixture);
bootstrapApplication(Fixture);
