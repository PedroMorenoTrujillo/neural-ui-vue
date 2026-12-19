import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  NeuSelectComponent,
  NeuSelectItemDirective,
  NeuSelectSelectedDirective,
  NeuSelectGroupDirective,
  NeuSelectLoaderDirective,
  NeuSelectFilterDirective,
  NeuSelectDropdownIconDirective,
  NeuSelectClearIconDirective,
  NeuSelectFilterIconDirective,
  NeuSelectLoadingIconDirective,
  NeuSelectHeaderDirective,
  NeuSelectFooterDirective,
  NeuSelectEmptyDirective,
  NeuSelectEmptyFilterDirective,
} from '@neural-ui/core/select';
import { data } from './cases.ts';
import { ViewChild } from '@angular/core';
class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  control;
  value = signal([1]);
  single = () => this.mode() === 'single' || this.mode() === 'custom';
  save(v) {
    this.value.set(v);
    this.log('value', v);
  }
  log(k, v) {
    this.events.push([k, v]);
  }
  reset() {
    this.control.reset();
  }

  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
ViewChild(NeuSelectComponent)(Fixture.prototype, 'control');
Component({
  selector: 'main',
  imports: [
    NeuSelectComponent,
    NeuSelectItemDirective,
    NeuSelectSelectedDirective,
    NeuSelectGroupDirective,
    NeuSelectLoaderDirective,
    NeuSelectFilterDirective,
    NeuSelectDropdownIconDirective,
    NeuSelectClearIconDirective,
    NeuSelectFilterIconDirective,
    NeuSelectLoadingIconDirective,
    NeuSelectHeaderDirective,
    NeuSelectFooterDirective,
    NeuSelectEmptyDirective,
    NeuSelectEmptyFilterDirective,
  ],
  template: `<form><neu-select [name]="'cities'" [label]="'Ciudad'" [mode]="single()?'single':'multiple'" [value]="value()" [options]="mode()==='empty'||mode()==='lazy'||mode()==='groups'?data.empty:mode()==='virtual'?data.rows:data.items" [groups]="mode()==='groups'?data.groups:data.empty" [groupConfig]="data.groupConfig" [selectionOptions]="mode()==='limit'?data.limit:data.choice" [loading]="mode()==='loading'||mode()==='lazy'" [virtualScroll]="mode()==='virtual'||mode()==='lazy'" [virtualScrollVisibleItems]="3" [virtualScrollBuffer]="1" [lazy]="mode()==='lazy'" [totalItems]="50" [clearable]="true" [searchable]="mode()!=='virtual'" [autofocusFilter]="mode()==='groups'" [floatingLabel]="mode()==='single'" [required]="true" [disabled]="mode()==='disabled'" [readonly]="mode()==='read'" [invalid]="mode()==='error'" [errorMessage]="mode()==='error'?'Invalid':''" [hint]="'Test'" [filterValue]="mode()==='controlled'?'al':null" [open]="mode()==='controlled'?true:undefined" (valueChange)="save($event)" (openChange)="log('open',$event)" (opened)="log('opened',true)" (closed)="log('closed',true)" (filterChange)="log('search',$event)" (dataRequest)="log('request',$event)" (optionActivated)="log('activate',[$event.value,$event.source])" (focusEntered)="log('focus',true)" (focusLeft)="log('blur',true)" (touch)="log('touch',true)" (cleared)="log('clear',$event.source)">@if(mode()==='custom'||mode()==='groups'){<ng-template neuSelectItem let-o let-i="index" let-s="selected"><b>{{i}} {{o.label}} {{s}}</b></ng-template>}@if(mode()==='custom'||mode()==='groups'){<ng-template neuSelectSelected let-a="options"><i>{{a.length}}</i></ng-template>}@if(mode()==='custom'||mode()==='groups'){<ng-template neuSelectGroup let-l="label"><b>{{l}}</b></ng-template>}@if(true){<ng-template neuSelectLoader let-i><i>{{i}}</i></ng-template>}@if(mode()==='custom'){<ng-template neuSelectFilter let-f="filter"><button type="button" (click)="f('al')">Filter</button></ng-template>}@if(mode()==='custom'||mode()==='groups'){<ng-template neuSelectDropdownIcon let-a="active"><i>{{a}}</i></ng-template>}@if(mode()==='custom'||mode()==='groups'){<ng-template neuSelectClearIcon ><i>ClearIcon</i></ng-template>}@if(mode()==='custom'||mode()==='groups'){<ng-template neuSelectFilterIcon ><i>FilterIcon</i></ng-template>}@if(true){<ng-template neuSelectLoadingIcon ><i>LoadingIcon</i></ng-template>}@if(mode()==='custom'||mode()==='groups'){<ng-template neuSelectHeader ><i>Header</i></ng-template>}@if(mode()==='custom'||mode()==='groups'){<ng-template neuSelectFooter ><i>Footer</i></ng-template>}@if(true){<ng-template neuSelectEmpty ><i>Empty</i></ng-template>}@if(mode()==='custom'||mode()==='groups'){<ng-template neuSelectEmptyFilter ><i>EmptyFilter</i></ng-template>}</neu-select><button type="button" (click)="reset()">Reset</button></form>`,
})(Fixture);
bootstrapApplication(Fixture);
