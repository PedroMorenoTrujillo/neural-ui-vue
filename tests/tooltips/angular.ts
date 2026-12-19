import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuTooltipDirective } from '@neural-ui/core/tooltip';

class Fixture {
  events: unknown[] = [];
  mode = signal('');

  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuTooltipDirective],
  template: `<span style="display:inline-block;margin:180px 250px" [neuTooltip]="mode()==='empty'?'':mode()==='edge'?'Copiar el enlace a esta página':'Ayuda'" [neuTooltipPosition]="mode()==='edge'?'top':mode()||'top'" [neuTooltipDisabled]="mode()==='disabled'">Texto</span>`,
})(Fixture);
bootstrapApplication(Fixture);
