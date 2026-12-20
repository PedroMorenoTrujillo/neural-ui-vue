import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  NeuPickListComponent,
  NeuOrderListComponent,
  NeuPickListItemDirective,
  NeuOrderListItemDirective,
} from '@neural-ui/core/pick-list';
import { data, enabledRows } from './cases.ts';

class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  items = signal<typeof data>(enabledRows.slice(0, 4));
  source = signal<typeof data>(enabledRows.slice(0, 4));
  target = signal<typeof data>(enabledRows.slice(4));
  drop({ originalEvent, ...e }) {
    this.events.push({ ...e, event: originalEvent.type });
  }
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this, disabledRows: () => {this.items.set(data.slice(0,4));this.source.set(data.slice(0,4));this.target.set(data.slice(4));} });
  }
}
Component({
  selector: 'main',
  imports: [
    NeuPickListComponent,
    NeuOrderListComponent,
    NeuPickListItemDirective,
    NeuOrderListItemDirective,
  ],
  template: `@if(mode()==='plain'){<neu-order-list [items]="items()"/><neu-pick-list [source]="source()" [target]="target()"/>}@else if(mode().startsWith('pick')){<neu-pick-list [source]="source()" [target]="target()" [dragDrop]="mode()==='pick-drag'" [filter]="true" [moveAllScope]="mode()==='pick-all'?'all':'filtered'" (itemsChange)="events.push($event);source.set($event.source);target.set($event.target)" (sourceChange)="events.push($event)" (targetChange)="events.push($event)" (sourceSelectionChange)="events.push($event)" (targetSelectionChange)="events.push($event)" (sourceFilterChange)="events.push($event)" (targetFilterChange)="events.push($event)" (itemDrop)="drop($event)"><ng-template neuPickListItem let-item let-l="location" let-s="selected"><b>{{l}} {{item.label}} {{s}}</b></ng-template></neu-pick-list>}@else{<neu-order-list [items]="items()" [filter]="true" [selectionKeys]="mode()==='fixed'?['c']:undefined" [dragDrop]="mode()==='drag'" (orderChange)="items.set($event);events.push($event)" (filterChange)="events.push($event)" (selectionChange)="events.push($event)" (itemDrop)="drop($event)"><ng-template neuOrderListItem let-item let-i="index" let-s="selected"><b>{{i}} {{item.label}} {{s}}</b></ng-template></neu-order-list>}`,
})(Fixture);
bootstrapApplication(Fixture);
