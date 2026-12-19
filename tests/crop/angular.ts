import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuImageCropperComponent } from '@neural-ui/core/image-cropper';

class Fixture {
  events: unknown[] = [];
  mode = signal('');

  file = signal<File | null>(null);
  setup = Object.assign(window, { setFile: (f) => this.file.set(f) });
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuImageCropperComponent],
  template: `<neu-image-cropper [file]="file()" [locale]="mode()==='es'?'es':'en'" [aspectRatio]="mode()==='wide'?2:1" (cropped)="events.push($event)" (cancelRequested)="events.push('cancel')"/>`,
})(Fixture);
bootstrapApplication(Fixture);
