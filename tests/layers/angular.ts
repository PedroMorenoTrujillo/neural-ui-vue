import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuBottomSheetComponent } from '@neural-ui/core/bottom-sheet';
import { NeuSidebarComponent } from '@neural-ui/core/sidebar';

class Fixture {
  events: unknown[] = [];
  mode = signal('');

  side = signal(false);
  sheet = signal(false);
  removed = signal(false);
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuBottomSheetComponent, NeuSidebarComponent],
  template: `<button id="start" (click)="side.set(true)">Sidebar</button><button id="sheet" (click)="sheet.set(true)">Sheet</button><neu-sidebar #sb [open]="side()" [persistent]="mode()==='persistent'" [hideHeader]="mode()==='hidden'" [side]="mode()==='right'?'right':'left'" (collapsedChange)="events.push($event)" (opened)="events.push('side-open')" (closed)="events.push('side-close')" (closeRequested)="events.push($event.reason);side.set(false)"><b neu-sidebar-header>Menu</b><button id="nested" (click)="sheet.set(true)">Nested</button><button id="collapse" (click)="sb.toggleCollapsed()">Toggle</button><a neu-sidebar-footer href="#end">End</a></neu-sidebar><neu-bottom-sheet [open]="sheet()" [disableClose]="mode()==='locked'" [title]="mode()==='full'?'':'Sheet'" [size]="mode()==='full'?'full':'md'" [initialFocus]="mode()==='custom'?'#special':mode()==='full'?'container':'first'" (opened)="events.push('sheet-open')" (closed)="events.push('sheet-close')" (closeRequested)="events.push($event.reason);sheet.set(false)"><button disabled>Hidden</button>@if(!removed()){<button id="special" (click)="removed.set(true)">Remove</button>}<input aria-label="Name"/></neu-bottom-sheet>`,
})(Fixture);
bootstrapApplication(Fixture);
