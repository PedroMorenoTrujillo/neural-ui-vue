import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuInlineEditorComponent } from '@neural-ui/core/inline-editor';
import { data } from './cases.ts';
import { NEURAL_NOW } from '@neural-ui/core/foundation';
class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  val = signal('A');
  change = Object.assign(window, { change: (v) => this.val.set(v) });
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuInlineEditorComponent],
  template: `@if(mode()==='auto'){<neu-inline-editor #editor [startInEdit]="true" [value]="''" (editStart)="events.push(['auto',$event])"/><button (click)="editor.reset()">Reset</button>}@else{<neu-inline-editor [value]="val()" [type]="data.types[mode()]||'text'" [options]="data.options" [saveOnBlur]="mode()==='blur'" [readonly]="mode()==='readonly'" [disabled]="mode()==='disabled'" [hidden]="mode()==='hidden'" (valueChange)="events.push($event);val.set($event)" (editStart)="events.push(['start',$event])" (editCancel)="events.push(['cancel',$event])" (valueCommitted)="events.push($event)" (touch)="events.push('touch')"/><button id="out">Outside</button>}`,
})(Fixture);
bootstrapApplication(Fixture, {
  providers: [{ provide: NEURAL_NOW, useValue: () => new Date(2024, 1, 14, 12) }],
});
