import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuKanbanComponent } from '@neural-ui/core/kanban';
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
  imports: [NeuKanbanComponent],
  template: `<neu-kanban [columns]="mode()==='duplicate'?data.duplicate:mode()==='card'?data.card:mode()==='empty'?data.empty:data.normal" [attr.dir]="mode()==='rtl'?'rtl':'ltr'" [columnWidth]="'280px'" [showCounts]="mode()!=='compact'" [showWipLimit]="mode()!=='compact'" (cardMove)="events.push($event)"/>`,
})(Fixture);
bootstrapApplication(Fixture);
