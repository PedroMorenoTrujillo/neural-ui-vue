import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  NeuTreeSelectComponent,
  NeuTreeSelectHeaderDirective,
  NeuTreeSelectFooterDirective,
  NeuTreeSelectEmptyDirective,
  NeuTreeSelectSelectedDirective,
  NeuTreeSelectNodeDirective,
} from '@neural-ui/core/tree-select';
import { data } from './cases.ts';

class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  value = signal(null);
  multi = signal([]);
  expanded = signal([]);
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [
    NeuTreeSelectComponent,
    NeuTreeSelectHeaderDirective,
    NeuTreeSelectFooterDirective,
    NeuTreeSelectEmptyDirective,
    NeuTreeSelectSelectedDirective,
    NeuTreeSelectNodeDirective,
  ],
  template: `<neu-tree-select #picker [label]="'Category'" [clearable]="true" [nodes]="mode()==='virtual'?data.many:data.nodes" [mode]="mode()==='multi'?'multiple':'single'" [selectionStrategy]="'propagated'" [expandedKeys]="expanded()" [value]="mode()==='multi'?multi():value()" [disabled]="mode()==='off'" [readonly]="mode()==='read'" [searchable]="mode()!=='virtual'" [virtualizationOptions]="mode()==='virtual'?data.config:data.normal" (valueChange)="events.push(['selected',$event]);mode()==='multi'?multi.set($event):value.set($event)" (expandedKeysChange)="events.push(['expanded',$event]);expanded.set($event)" (nodeExpanded)="events.push(['expand',$event.value])" (nodeCollapsed)="events.push(['collapse',$event.value])" (rangeChange)="events.push(['range',$event])" (childrenRequest)="events.push(['request',$event])" (filter)="events.push(['filter',$event.query])" (opened)="events.push('open')" (closed)="events.push('close')" (touch)="events.push('touch')" (cleared)="events.push('clear')">@if(mode()==='custom'){<ng-template neuTreeSelectNode let-node let-level="level"><i>{{level}}/{{node.label}}</i></ng-template><ng-template neuTreeSelectHeader><b>Header</b></ng-template><ng-template neuTreeSelectFooter><b>Footer</b></ng-template><ng-template neuTreeSelectSelected let-node><strong>{{node.label}}</strong></ng-template><ng-template neuTreeSelectEmpty><p>Empty</p></ng-template>}</neu-tree-select><button (click)="picker.reset()">Reset</button>`,
})(Fixture);
bootstrapApplication(Fixture);
