import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  NeuTimelineComponent,
  NeuTimelineItemDirective,
  NeuTimelineMarkerDirective,
} from '@neural-ui/core/timeline';
import { NeuTimelineGridComponent } from '@neural-ui/core/timeline-grid';
import { NeuScrollTopComponent, NeuScrollTopIconDirective } from '@neural-ui/core/scroll-top';
import { data } from './cases.ts';

class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  item = signal(null);
  slot = signal(null);
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [
    NeuTimelineComponent,
    NeuTimelineItemDirective,
    NeuTimelineMarkerDirective,
    NeuTimelineGridComponent,
    NeuScrollTopComponent,
    NeuScrollTopIconDirective,
  ],
  template: `<neu-timeline [items]="data.items" [reverse]="!!mode()" [align]="mode()||'left'" [density]="mode()?'compact':'normal'" [ariaLabel]="'Activity'"/>
<neu-timeline [items]="data.items"><ng-template neuTimelineItem let-i let-idx="index"><b>{{idx}} {{i.title}}</b></ng-template><ng-template neuTimelineMarker let-i><i>{{i.id}}</i></ng-template></neu-timeline>
<neu-timeline-grid [rows]="data.rows" [columns]="data.columns" [stickyLabels]="!mode()" [density]="mode()?'relaxed':'normal'" [selectedItemId]="item()" [selectedSlot]="slot()" (itemClick)="item.set($event.id);events.push($event)" (slotClick)="slot.set($event);events.push($event)"/>
<div id="box" style="overflow:auto;height:60px;position:relative"><div style="height:300px">Scroll</div><neu-scroll-top [target]="'parent'" [threshold]="20" [behavior]="'auto'">@if(mode()){<ng-template neuScrollTopIcon><b>Up</b></ng-template>}</neu-scroll-top></div>`,
})(Fixture);
bootstrapApplication(Fixture);
