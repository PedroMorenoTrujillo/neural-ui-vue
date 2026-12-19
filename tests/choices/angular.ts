import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  NeuListboxComponent,
  NeuListboxItemDirective,
  NeuListboxIndicatorDirective,
  NeuListboxGroupDirective,
  NeuListboxFilterDirective,
  NeuListboxLoaderDirective,
  NeuListboxHeaderDirective,
  NeuListboxFooterDirective,
  NeuListboxEmptyDirective,
  NeuListboxEmptyFilterDirective,
} from '@neural-ui/core/listbox';
import { data } from './cases.ts';

class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  log(label, event) {
    const { originalEvent, ...other } = event ?? {};
    this.events.push([
      label,
      event instanceof Event
        ? event.type
        : originalEvent
          ? { ...other, type: originalEvent.type }
          : (event ?? null),
    ]);
  }
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [
    NeuListboxComponent,
    NeuListboxItemDirective,
    NeuListboxIndicatorDirective,
    NeuListboxGroupDirective,
    NeuListboxFilterDirective,
    NeuListboxLoaderDirective,
    NeuListboxHeaderDirective,
    NeuListboxFooterDirective,
    NeuListboxEmptyDirective,
    NeuListboxEmptyFilterDirective,
  ],
  template: `@if(mode().startsWith('slot')){<neu-listbox [groups]="mode()==='slot'?data.groups:[]" [groupConfig]="data.config" [filterConfig]="data.filter" [checkmark]="true" [lazy]="mode()==='slot-load'" [loading]="mode()==='slot-load'" [totalItems]="4" [searchable]="true" [virtualScroll]="mode()==='slot-load'" (valueChange)="events.push($event)"><ng-template neuListboxHeader><i>Start</i></ng-template><ng-template neuListboxFooter><i>End</i></ng-template><ng-template neuListboxEmpty><b>Empty</b></ng-template><ng-template neuListboxEmptyFilter><b>Missing</b></ng-template><ng-template neuListboxGroup let-label="label"><b>{{label}}</b></ng-template><ng-template neuListboxItem let-o let-i="index" let-a="active"><b>{{i}} {{o.label}} {{a}}</b></ng-template><ng-template neuListboxIndicator let-s><i>{{s}}</i></ng-template><ng-template neuListboxFilter let-f="filter" let-r="reset"><button (click)="f('zz')">Query</button><button (click)="r()">Reset</button></ng-template><ng-template neuListboxLoader let-i><i>Loading {{i}}</i></ng-template></neu-listbox>}@else{<form><neu-listbox [options]="mode()==='virtual'?data.large:data.small" [label]="'People'" [name]="'users'" [mode]="mode()==='single'?'single':'multiple'" [searchable]="true" [checkbox]="mode()!=='single'" [invalid]="mode()==='readonly'" [disabled]="mode()==='disabled'" [readonly]="mode()==='readonly'" [striped]="true" [virtualScroll]="mode()==='virtual'||mode()==='lazy'" [virtualScrollViewportItems]="4" [virtualScrollBuffer]="1" [lazy]="mode()==='lazy'" [totalItems]="100" [scrollHeight]="'200px'" [dragdrop]="mode()==='drag'" (valueChange)="events.push($event)" (focusEntered)="log('focusEntered',$event)" (focusLeft)="log('focusLeft',$event)" (touch)="log('touch',$event)" (optionActivated)="log('optionActivated',$event)" (dataRequest)="log('dataRequest',$event)" (filterChange)="log('filterChange',$event)" (rangeChange)="log('rangeChange',$event)" (drop)="log('drop',$event)"/></form>}`,
})(Fixture);
bootstrapApplication(Fixture);
