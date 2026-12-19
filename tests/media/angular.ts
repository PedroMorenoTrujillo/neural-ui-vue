import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  NeuGalleryComponent,
  NeuGalleryItemDirective,
  NeuGalleryCaptionDirective,
} from '@neural-ui/core/gallery';
import { NeuImageViewerDirective } from '@neural-ui/core/image-viewer';
import { data } from './cases.ts';

class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;

  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [
    NeuGalleryComponent,
    NeuGalleryItemDirective,
    NeuGalleryCaptionDirective,
    NeuImageViewerDirective,
  ],
  template: `<span [neuImageViewer]="data" [neuIvIndex]="1" (opened)="events.push('open')" (closed)="events.push('close')">Open image viewer</span>
<neu-gallery [items]="mode()==='empty'?[]:mode()==='single'?data.slice(0,1):data" [activeIndex]="mode()==='controlled'?1:null" [previewEnabled]="mode()!=='static'" [showCounter]="true" [maxZoom]="1.5" [objectFit]="mode()==='static'?'cover':'contain'" [thumbnailPosition]="mode()==='static'?'start':'bottom'" [circular]="mode()==='wrap'" (activeIndexChange)="events.push($event)" (previewChange)="events.push($event)" (zoomChange)="events.push($event)" (rotationChange)="events.push($event)" (flipChange)="events.push($event)" (imageError)="events.push($event.index)">
@if(mode()==='slots'){<ng-template neuGalleryItem let-item let-index="index" let-active="active"><strong>{{item.alt}} {{index}} {{active}}</strong></ng-template><ng-template neuGalleryCaption let-item let-index="index"><i>{{index}} {{item.alt}}</i></ng-template>}
</neu-gallery>`,
})(Fixture);
bootstrapApplication(Fixture);
