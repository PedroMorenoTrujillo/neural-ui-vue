import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuRichTextEditorComponent } from '@neural-ui/core/rich-text-editor';
import { data } from './cases.ts';

class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  value = signal(data.html);
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuRichTextEditorComponent],
  template: `<neu-rich-text-editor #editor [label]="mode()==='empty'?'':'Message'" [hint]="'Check'" [value]="mode()==='empty'?'':value()" [showPreview]="true" [variables]="data.variables" [size]="mode()==='small'?'sm':mode()==='large'?'lg':'md'" [readonly]="mode()==='locked'" [disabled]="mode()==='disabled'" [hidden]="mode()==='hidden'" [errorMessage]="mode()==='error'?'Required':''" [maxPastedImageBytes]="120" (valueChange)="events.push(['value',$event]);value.set($event)" (valueCommitted)="events.push(['commit',$event])" (imageRejected)="events.push(['rejected',$event.reason,$event.maxBytes])" (touch)="events.push(['touch'])"/><button>Outside</button><button (click)="editor.reset()">Reset</button>`,
})(Fixture);
bootstrapApplication(Fixture);
