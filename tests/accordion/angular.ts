import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  NeuAccordionComponent,
  NeuAccordionHeaderDirective,
  NeuAccordionBodyDirective,
} from '@neural-ui/core/accordion';
import { data } from './cases.ts';

class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  revised = data.map((item) => ({ ...item, content: '<small>Changed</small>' }));

  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuAccordionComponent, NeuAccordionHeaderDirective, NeuAccordionBodyDirective],
  template: `@if(mode()==='slots'||mode()==='accepted'){<neu-accordion [items]="data" [expandedKeys]="mode()==='accepted'?[0]:[-0]" (expandedKeysChange)="events.push($event)"><ng-template neuAccordionHeader let-item let-expanded="expanded"><strong>{{item.title}}-{{expanded}}</strong></ng-template><ng-template neuAccordionBody let-item let-expanded="expanded"><i>{{item.title}}-{{expanded}}</i></ng-template></neu-accordion>}@else{<neu-accordion [items]="mode()==='update'?revised:data" [multiple]="mode()==='multiple'" [bordered]="!mode()" [initialExpandedKeys]="['a/b']" (expandedKeysChange)="events.push($event)" (panelToggle)="events.push($event)"/>}`,
})(Fixture);
bootstrapApplication(Fixture);
