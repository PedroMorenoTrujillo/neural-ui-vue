import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuToolbarComponent } from '@neural-ui/core/toolbar';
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
  imports: [NeuToolbarComponent],
  template: `<neu-toolbar [actions]="mode()==='empty'?[]:data" [size]="mode()==='small'?'sm':'md'" [bordered]="!!mode()" [shadow]="mode()==='shadow'" [wrap]="mode()==='wrap'?'wrap':'nowrap'" [density]="mode()==='compact'?'compact':'normal'" (actionSelected)="events.push($event.id)"><b neu-toolbar-start>A</b><em neu-toolbar-center>C</em><i neu-toolbar-end>E</i>@if(mode()==='wrap'){<small neu-toolbar-secondary>Extra</small>}<span>Z</span></neu-toolbar>`,
})(Fixture);
bootstrapApplication(Fixture);
