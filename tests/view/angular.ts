import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  NeuDataViewComponent,
  NeuDataViewHeaderDirective,
  NeuDataViewFooterDirective,
  NeuDataViewItemDirective,
} from '@neural-ui/core/data-view';
import { NeuToastContainerComponent } from '@neural-ui/core/toast';
import { data } from './cases.ts';
import { NeuToastService } from '@neural-ui/core/toast';
import { inject } from '@angular/core';
class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  view = signal('list');
  service = inject(NeuToastService);
  notify = (k) => {
    const service = this.service,
      events = this.events;
    const send = (kind: string) => {
      switch (kind) {
        case 'stack':
          service.setPosition('bottom-left');
          events.push(
            service.success('Ok', { duration: 0, title: 'Done' }),
            service.warning('Check', { duration: 0 }),
            service.error('Failed', {
              action: {
                label: 'Retry',
                onAction: () => {
                  events.push('action');
                },
              },
            }),
          );
          break;
        case 'timer': {
          const id = service.info('Timer', { duration: 350 });
          service.pause(id);
          events.push(id);
          break;
        }
        case 'resume':
          service.resume(events.at(-1));
          break;
        case 'clear':
          service.clear();
          break;
      }
    };
    send(k);
  };
  constructor() {
    Object.assign(window, {
      events: this.events,
      state: (s) => this.mode.set(s),
      fixture: this,
      notify: this.notify,
    });
  }
}
Component({
  selector: 'main',
  imports: [
    NeuDataViewComponent,
    NeuDataViewHeaderDirective,
    NeuDataViewFooterDirective,
    NeuDataViewItemDirective,
    NeuToastContainerComponent,
  ],
  template: `<neu-data-view [items]="data.items" [mode]="view()" [sortOptions]="data.sort" [searchFields]="data.fields" [pageSize]="2" [loading]="mode()==='loading'" [total]="mode()==='remote'?33:undefined" [currentPage]="mode()==='remote'?3:undefined" (modeChange)="view.set($event);events.push($event)" (sortChange)="events.push($event)" (pageChange)="events.push($event)" (searchChange)="events.push($event)"><ng-template neuDataViewHeader><b>Items</b></ng-template><ng-template neuDataViewItem let-r let-i="index"><i>{{i}} {{r.name}}</i></ng-template><ng-template neuDataViewFooter><b>End</b></ng-template></neu-data-view><button type="button" id="show" (click)="notify('stack')">Show</button><neu-toast-container/>`,
})(Fixture);
bootstrapApplication(Fixture);
