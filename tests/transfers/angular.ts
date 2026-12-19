import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  NeuDragDropGroupDirective,
  NeuDropZoneDirective,
  NeuDraggableDirective,
  NeuDragHandleDirective,
} from '@neural-ui/core/drag-drop';
import { data } from './cases.ts';

class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  reject = () => false;
  record(t, e) {
    data(this.events, t, e);
  }
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [
    NeuDragDropGroupDirective,
    NeuDropZoneDirective,
    NeuDraggableDirective,
    NeuDragHandleDirective,
  ],
  template: `<section [neuDragDropGroupDisabled]="mode()==='off'" neuDragDropGroup style="display:flex"><div [style.display]="mode()==='horizontal'?'flex':null" [neuDropOrientation]="mode()==='horizontal'?'horizontal':'vertical'" [neuDropSortingDisabled]="mode()==='unsorted'" [neuDropZone]="'left'" [neuDropScope]="'x'" [neuDropRole]="'group'" [neuDropAriaLabel]="'Source'" (dragLeave)="record('leave',$event)" (drop)="record('source',$event)" style="width:160px;height:120px"><div [neuDraggable]="'one'" [neuDragScope]="['x','y']" [neuDragPointer]="mode()!=='keyboard'" [neuDragEffect]="'copy'" [neuDragAriaLabel]="'Move'" (dragStart)="record('start',$event)" (dragMove)="record('move',$event)" (dragEnd)="record('end',$event)"><span neuDragHandle [neuDragHandleDisabled]="mode()==='locked'">Move</span></div><div [neuDraggable]="'two'" [neuDragRole]="'presentation'" [neuDraggableDisabled]="mode()==='disabled'">Other</div></div><div style="width:160px;height:120px" [neuDropZone]="'right'" [neuDropScope]="mode()==='wrong'?'other':'y'" [neuDropAccept]="mode()==='reject'?reject:null" [neuDropAriaLabel]="'Destination'" (dragEnter)="record('enter',$event)" (drop)="record('target',$event)">Destination</div></section><div [neuDraggable]="'free'" [neuDragAriaLabel]="'Free'" (dragStart)="record('free-start',$event)" (dragMove)="record('free-move',$event)" (dragEnd)="record('free-end',$event)">Free</div>`,
})(Fixture);
bootstrapApplication(Fixture);
