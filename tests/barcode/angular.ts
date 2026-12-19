import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuBarcodeScannerComponent } from '@neural-ui/core/barcode-scanner';

class Fixture {
  events: unknown[] = [];
  mode = signal('');

  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuBarcodeScannerComponent],
  template: `@if(mode()!=='off'){<neu-barcode-scanner [allowImage]="mode()!=='camera'" (scanError)="events.push($event)" (scanned)="events.push($event)"/>}`,
})(Fixture);
bootstrapApplication(Fixture);
