import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuPdfViewerComponent } from '@neural-ui/core/pdf-viewer';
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
  imports: [NeuPdfViewerComponent],
  template: `<neu-pdf-viewer [source]="mode()==='blob'?data.blob:mode()==='broken'?data.broken:data.bytes" [workerSrc]="mode()==='blocked'||!mode()?'https://example.invalid/worker.mjs':'/worker.mjs'" [filename]="'fixture.pdf'" (pageChange)="events.push($event)" (loadError)="events.push($event)"/>`,
})(Fixture);
bootstrapApplication(Fixture);
