import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuNotificationCenterComponent } from '@neural-ui/core/notification-center';

import { inject } from '@angular/core';
import { NeuNotificationService } from '@neural-ui/core/notification-center';
class Fixture {
  events: unknown[] = [];
  mode = signal('');

  service = inject(NeuNotificationService);
  notices = Object.assign(window, { notices: this.service });
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuNotificationCenterComponent],
  template: `<div style="text-align:right"><neu-notification-center/></div>`,
})(Fixture);
bootstrapApplication(Fixture);
