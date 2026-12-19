import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuTableComponent, NeuTableFilterDirective } from '@neural-ui/core/table';
import { data } from './cases.ts';

class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  query = signal(data.query);
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuTableComponent, NeuTableFilterDirective],
  template: `@if(mode()==='custom'){<neu-table [rowKey]="data.key" [data]="data.rows" [columns]="data.columns" [query]="query()" [filterOptions]="data.row" (queryChange)="query.set($event);events.push($event)"><ng-template neuTableFilter="name" let-apply="apply" let-clear="clear" let-rule="rule" let-value="value"><button id="custom" (click)="apply('Al')">{{rule}}-{{value}}</button><button id="reset" (click)="clear()">Clear</button></ng-template></neu-table>}@else{<neu-table [rowKey]="data.key" [data]="data.rows" [columns]="data.columns" [query]="query()" [filterOptions]="mode()==='immediate'?data.immediate:mode()==='menu'?data.menu:data.row" (queryChange)="query.set($event);events.push($event)"/>}`,
})(Fixture);
bootstrapApplication(Fixture);
