import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  NeuCascadeSelectComponent,
  NeuCascadeSelectItemDirective,
  NeuCascadeSelectSelectedDirective,
  NeuCascadeSelectHeaderDirective,
  NeuCascadeSelectFooterDirective,
  NeuCascadeSelectEmptyDirective,
} from '@neural-ui/core/cascade-select';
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
  imports: [
    NeuCascadeSelectComponent,
    NeuCascadeSelectItemDirective,
    NeuCascadeSelectSelectedDirective,
    NeuCascadeSelectHeaderDirective,
    NeuCascadeSelectFooterDirective,
    NeuCascadeSelectEmptyDirective,
  ],
  template: `<neu-cascade-select #picker [options]="mode()==='empty'?[]:data" [value]="value()" [label]="'Category'" [clearable]="true" [disabled]="mode()==='disabled'" [readonly]="mode()==='locked'" [hidden]="mode()==='hidden'" [style.margin-top.px]="mode()==='below'?350:0" (opened)="events.push('open')" (closed)="events.push('close')" (valueChange)="value.set($event);events.push(['selected',$event])" (groupChange)="events.push(['group',$event])" (optionActivated)="events.push(['activate',$event.source,$event.value])" (touch)="events.push('touch')">@if(mode()==='custom'||mode()==='empty'){<ng-template neuCascadeSelectHeader><b>Header</b></ng-template><ng-template neuCascadeSelectItem let-entry let-depth="depth" let-branch="hasChildren"><b>{{entry.label}}/{{depth}}/{{branch}}</b></ng-template><ng-template neuCascadeSelectSelected let-entry><i>{{entry?.label||'Pick'}}</i></ng-template><ng-template neuCascadeSelectFooter><b>Footer</b></ng-template><ng-template neuCascadeSelectEmpty><i>Nothing</i></ng-template>}</neu-cascade-select><button (click)="picker.reset()">Reset</button>`,
})(Fixture);
bootstrapApplication(Fixture);
