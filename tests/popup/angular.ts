import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuPopoverDirective } from '@neural-ui/core/popover';
import { NeuContextMenuDirective, NeuContextMenuItemDirective } from '@neural-ui/core/context-menu';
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
  imports: [NeuPopoverDirective, NeuContextMenuDirective, NeuContextMenuItemDirective],
  template: `<button style="margin:100px 200px" [neuPopover]="mode()==='template'?body:null" [neuPopoverText]="'Content'" [neuPopoverPosition]="mode()==='top'?'top':mode()==='left'?'left':mode()==='right'?'right':'bottom'" [neuPopoverTrigger]="mode()==='hover'?'hover':mode()==='focus'?'focus':'click'" [neuPopoverDisabled]="mode()==='off'" [neuPopoverContext]="{name:'Ada'}" (popoverOpened)="events.push('open')" (popoverClosed)="events.push('close')">Details</button><ng-template #body let-name="name"><b>{{name}}</b></ng-template><div [neuContextMenu]="data" [neuContextMenuDisabled]="mode()==='off'" (menuOpened)="events.push('show')" (menuClosed)="events.push('hide')" (menuItemClick)="events.push($event.key)">Actions@if(mode()==='template'){<ng-template neuContextMenuItem let-item><b>{{item.label}}</b></ng-template>}</div>`,
})(Fixture);
bootstrapApplication(Fixture);
