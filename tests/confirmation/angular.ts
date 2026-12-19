import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuConfirmDialogComponent } from '@neural-ui/core/confirm-dialog';
import { data } from './cases.ts';
import { inject } from '@angular/core';
import { NeuConfirmDialogService } from '@neural-ui/core/confirm-dialog';
import { NeuDialogComponent, NeuDialogService } from '@neural-ui/core/modal';
import { DialogRef, DIALOG_DATA } from '@angular/cdk/dialog';
class Custom {
  ref = inject(DialogRef);
  data = inject(DIALOG_DATA);
}
Component({
  selector: 'test-dialog',
  template:
    '<h2>{{data.title}}</h2><button id="done" (click)="ref.close(&quot;ok&quot;)">{{data.data}}</button>',
})(Custom);
class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  confirm = inject(NeuConfirmDialogService);
  dialog = inject(NeuDialogService);
  ask() {
    this.confirm
      .confirm(this.mode() === 'simple' ? data.basic : data.full)
      .then((r) => this.events.push(r));
  }
  launch() {
    const ref = this.dialog.open(Custom, {
      title: 'Example',
      data: 'Hello',
      size: 'lg',
      layout: 'viewport',
      disableClose: this.mode() === 'locked',
    });
    ref.closed.subscribe((r) => this.events.push(r));
  }
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuDialogComponent],
  template: `<button id="confirm" (click)="ask()">Confirm</button><button id="dialog" (click)="launch()">Open</button>@if(mode()==='host'){<neu-dialog/>}`,
})(Fixture);
bootstrapApplication(Fixture);
