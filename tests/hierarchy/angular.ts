import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuTreeComponent, NeuTreeNodeDirective } from '@neural-ui/core/tree';
import { data } from './cases.ts';

class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  expanded = signal([]);
  check = signal(data.check);
  value = signal(data.base);
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuTreeComponent, NeuTreeNodeDirective],
  template: `<neu-tree [nodes]="mode()==='virtual'?data.rows:mode()==='empty'?[]:data.nodes" [hierarchy]="data[mode()]?.roots?data[mode()]:data.normal" [searchable]="true" [expandedKeys]="expanded()" [selection]="mode()==='check'?check():value()" [virtualization]="mode()==='virtual'?data.config:null" [reorderable]="mode()==='reorder'" (expandedKeysChange)="events.push(['expanded',$event]);expanded.set($event.keys)" (selectionChange)="events.push(['selection',$event]);mode()==='check'?($event.key==='2'?null:check.set($event.selection)):value.set($event.selection)" (childrenRequest)="events.push(['request',$event])" (nodeAction)="events.push(['action',$event])" (nodeMove)="events.push(['move',$event])">@if(mode()==='custom'){<ng-template neuTreeNode let-item let-level="level"><i>{{level}}/{{item}}</i></ng-template>}</neu-tree>`,
})(Fixture);
bootstrapApplication(Fixture);
