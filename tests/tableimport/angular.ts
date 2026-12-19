import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuDataImporterComponent } from '@neural-ui/core/data-importer';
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
  imports: [NeuDataImporterComponent],
  template: `<neu-data-importer [columns]="data" [disabled]="mode()==='locked'" [editable]="mode()==='edit'" (imported)="events.push($event)"/>`,
})(Fixture);
bootstrapApplication(Fixture);
