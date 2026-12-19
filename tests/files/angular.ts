import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuFileManagerComponent } from '@neural-ui/core/file-manager';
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
  imports: [NeuFileManagerComponent],
  template: `<neu-file-manager [entries]="data" [readonly]="mode()==='locked'" [folderId]="mode()==='nested'?'docs':mode()==='cycle'?'a':mode()==='absent'?'none':null" (folderIdChange)="events.push($event)" (request)="events.push($event)" />`,
})(Fixture);
bootstrapApplication(Fixture);
