import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuKeyFilterDirective } from '@neural-ui/core/key-filter';
import { NeuCopyTextDirective } from '@neural-ui/core/code-block';
import { NeuRippleDirective } from '@neural-ui/core/ripple';
import { NeuBlockUIDirective } from '@neural-ui/core/block-ui';
import { NeuAnimateOnScrollDirective } from '@neural-ui/core/animate-on-scroll';

import { ViewChild } from '@angular/core';
class Fixture {
  events: unknown[] = [];
  mode = signal('');

  pattern = /^[abc]*$/gy;
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
ViewChild(NeuKeyFilterDirective)(Fixture.prototype, 'filter');
window.validate = () =>
  window.events.push(window.fixture.filter.validate({ value: document.querySelector('input').value }));
Component({
  selector: 'main',
  imports: [
    NeuKeyFilterDirective,
    NeuCopyTextDirective,
    NeuRippleDirective,
    NeuBlockUIDirective,
    NeuAnimateOnScrollDirective,
  ],
  template: `<input aria-label="Code" [neuKeyFilter]="mode()==='hex'?'hex':mode()==='custom'?pattern:'int'" [neuKeyFilterValidateOnly]="mode()==='validate'"/><button [neuCopyText]="mode()" (neuCopyTextResult)="events.push($event)">Copy</button><button [neuRipple]="true" [neuRippleDuration]="400" [neuRippleDisabled]="mode()==='disabled'">Action</button><section [neuBlockUI]="mode()==='disabled'"><button>Test</button></section><div [neuAnimateOnScroll]="mode()!=='disabled'" [neuAnimateOnScrollOnce]="mode()==='once'" [neuAnimateOnScrollEnterClass]="'seen here'" [neuAnimateOnScrollLeaveClass]="'gone'">Watch</div>`,
})(Fixture);
bootstrapApplication(Fixture);
