import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuConfirmPopupComponent } from '@neural-ui/core/confirm-popup';
import { NeuSplitButtonComponent, NeuSplitButtonItemDirective } from '@neural-ui/core/split-button';
import { data } from './cases.ts';
import { inject } from '@angular/core';
import { NeuConfirmPopupService } from '@neural-ui/core/confirm-popup';
class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  svc = inject(NeuConfirmPopupService);
  ask() {
    this.svc.confirm({ message: 'Remove?', title: 'Confirm' }).then((v) => this.events.push(v));
  }
  bind = Object.assign(window, { ask: () => this.ask() });
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuConfirmPopupComponent, NeuSplitButtonComponent, NeuSplitButtonItemDirective],
  template: `<button id="ask" (click)="ask()">Ask</button>
@if(mode()!=='transfer'&&mode()!=='unmount'){<neu-confirm-popup [open]="mode()==='controlled'" [title]="'Alert'" [message]="'Question'" (accepted)="events.push('ok')" (rejected)="events.push('no')"/>}
@if(mode()!=='unmount'){<neu-confirm-popup/>}
@if(mode()==='slot'){<neu-split-button [actions]="data" [label]="'More'"><ng-template neuSplitButtonItem let-action><b>{{action.label}}</b></ng-template></neu-split-button>}
@else{<neu-split-button [label]="'Save'" [actions]="data" [loading]="mode()==='busy'" [disabled]="mode()==='disabled'" (primaryClick)="events.push('primary')" (actionClick)="events.push($event.id)" (opened)="events.push('open')" (closed)="events.push('close')"/>}`,
})(Fixture);
bootstrapApplication(Fixture);
