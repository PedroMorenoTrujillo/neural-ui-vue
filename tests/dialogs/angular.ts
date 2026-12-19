import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuDialogComponent } from '@neural-ui/core/modal';

class Fixture {
  events: unknown[] = [];
  mode = signal('');

  show = signal(false);
  nested = signal(false);
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuDialogComponent],
  template: `<button id="dialog-open" (click)="show.set(true)">Dialog</button>
<neu-dialog #first [open]="show()" [title]="'Document'" [size]="mode()==='small'?'sm':'md'" [draggable]="true" [resizable]="true" [maximizable]="true" [maximized]="mode()==='owned'?false:undefined" [disableClose]="mode()==='locked'" [layout]="mode()==='viewport'?'viewport':'auto'" (maximizedChange)="events.push($event)" (opened)="events.push('open')" (closed)="events.push('closed')" (closeRequested)="events.push($event.reason);show.set(false)">
<input aria-label="Draft"/><button id="open-nested" (click)="nested.set(true)">Nested</button>
<footer neu-dialog-footer><button id="apply" (click)="first.close()">Done</button></footer>
</neu-dialog>
<neu-dialog [open]="nested()" [title]="'Child'" (closeRequested)="events.push('nested-'+$event.reason);nested.set(false)"><p>Body</p></neu-dialog>`,
})(Fixture);
bootstrapApplication(Fixture);
