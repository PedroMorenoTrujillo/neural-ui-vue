import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuVirtualListComponent, NeuVirtualItemDirective } from '@neural-ui/core/virtual-list';
import {
  NeuCarouselComponent,
  NeuCarouselItemDirective,
  NeuCarouselHeaderDirective,
  NeuCarouselFooterDirective,
} from '@neural-ui/core/carousel';
import {
  NeuToggleButtonGroupComponent,
  NeuToggleButtonItemDirective,
} from '@neural-ui/core/toggle-button-group';
import { data } from './cases.ts';
import { ViewChild } from '@angular/core';
class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  selection = signal([]);
  record(e) {
    this.events.push([e.source, e.value, e.originalEvent.type]);
  }
  key = (x) => x;
  list;
  jump = (t) => this.list.scrollTo(t);
  constructor() {
    Object.assign(window, {
      events: this.events,
      state: (s) => this.mode.set(s),
      fixture: this,
      jump: this.jump,
    });
  }
}
ViewChild(NeuVirtualListComponent)(Fixture.prototype, 'list');
Component({
  selector: 'main',
  imports: [
    NeuVirtualListComponent,
    NeuVirtualItemDirective,
    NeuCarouselComponent,
    NeuCarouselItemDirective,
    NeuCarouselHeaderDirective,
    NeuCarouselFooterDirective,
    NeuToggleButtonGroupComponent,
    NeuToggleButtonItemDirective,
  ],
  template: `<neu-toggle-button-group [options]="data.options" [value]="selection()" [mode]="'multiple'" [disabled]="mode()==='off'" [readonly]="mode()==='lock'" (valueChange)="selection.set($event);events.push($event)" (optionActivated)="record($event)" (touch)="events.push('touch')"/>
<neu-toggle-button-group [options]="data.options" [size]="'sm'" (valueChange)="events.push($event)"><ng-template neuToggleButtonItem let-o let-s="selected"><b>{{o.label}} {{s}}</b></ng-template></neu-toggle-button-group>
<neu-carousel [items]="mode()==='empty'?[]:data.items" [circular]="mode()==='loop'" [autoplayInterval]="mode()==='auto'?120000:0" [orientation]="mode()==='vertical'?'vertical':'horizontal'" [verticalViewPortHeight]="'70px'" [responsiveOptions]="data.points" [numVisible]="3" [page]="mode()==='fixed'?1:null" (pageChange)="events.push($event)"><ng-template neuCarouselHeader><b>Slides</b></ng-template><ng-template neuCarouselItem let-o let-i="index"><i>{{i}} {{o}}</i></ng-template><ng-template neuCarouselFooter><b>End</b></ng-template></neu-carousel>
<neu-virtual-list [items]="mode()==='empty'?[]:data.rows" [itemKey]="key" [visibleRows]="4" [itemSize]="24" [variableHeight]="mode()==='variable'" (rangeChange)="events.push($event)"><ng-template neuVirtualItem let-item let-index="index"><div [style.height.px]="mode()==='variable'&&index%2?40:24">{{index}} {{item}}</div></ng-template></neu-virtual-list>`,
})(Fixture);
bootstrapApplication(Fixture);
