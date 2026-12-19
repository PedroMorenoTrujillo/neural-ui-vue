import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  NeuInputTagsComponent,
  NeuInputTagsRemoveIconDirective,
  NeuInputTagsGroupDirective,
  NeuInputTagsItemDirective,
  NeuInputTagsOptionDirective,
  NeuInputTagsHeaderDirective,
  NeuInputTagsFooterDirective,
} from '@neural-ui/core/input-tags';
import { data } from './cases.ts';

class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  items = signal([]);
  log(label, event) {
    const { originalEvent, ...other } = event ?? {};
    this.events.push([
      label,
      event instanceof Event
        ? event.type
        : originalEvent
          ? { ...other, type: originalEvent.type }
          : (event ?? null),
    ]);
  }
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [
    NeuInputTagsComponent,
    NeuInputTagsRemoveIconDirective,
    NeuInputTagsGroupDirective,
    NeuInputTagsItemDirective,
    NeuInputTagsOptionDirective,
    NeuInputTagsHeaderDirective,
    NeuInputTagsFooterDirective,
  ],
  template: `@if(mode()==='group'){<neu-input-tags [groups]="data.groups" [optionLabel]="'name'" [optionValue]="'id'" [optionDisabled]="'off'" [completeOnFocus]="true" [typeahead]="true" [delay]="0" [label]="'City'" (valueChange)="events.push($event)"><ng-template neuInputTagsHeader><b>Header</b></ng-template><ng-template neuInputTagsFooter><b>Footer</b></ng-template><ng-template neuInputTagsGroup let-g><b>{{g.label}}</b></ng-template><ng-template neuInputTagsOption let-o let-i="index" let-v="value"><i>{{i}} {{o.name}} {{v}}</i></ng-template><ng-template neuInputTagsItem let-v let-i="index" let-o="option" let-r="onRemove"><button class="remove" (click)="r($event,i)">{{v}} {{o.name}}</button></ng-template></neu-input-tags>}@else{<form><neu-input-tags #tags [label]="'Tags'" [hint]="'Pick or write'" [name]="'tags'" [required]="true" [typeahead]="true" [options]="data.options" [delay]="10" [maxItems]="3" [autoOptionFocus]="mode()==='auto'" [commitOnBlur]="true" [value]="items()" (valueChange)="items.set($event);events.push($event)" [disabled]="mode()==='disabled'" [readonly]="mode()==='read'" [invalid]="mode()==='error'" [loading]="mode()==='load'" (suggestionsRequest)="log('suggestionsRequest',$event)" (optionActivated)="log('optionActivated',$event)" (pasteResult)="log('pasteResult',$event)" (itemRemoved)="log('itemRemoved',$event)" (itemReordered)="log('itemReordered',$event)" (cleared)="log('cleared',$event)" (opened)="log('opened',$event)" (closed)="log('closed',$event)" (focusEntered)="log('focusEntered',$event)" (focusLeft)="log('focusLeft',$event)" (touch)="log('touch',$event)"><ng-template neuInputTagsRemoveIcon><i>remove</i></ng-template></neu-input-tags><button type="button" (click)="tags.clear()">Clear</button><button type="button" (click)="tags.reset()">Reset</button><button type="button" (click)="tags.reorder(0,1)">Reorder</button><button type="button" (click)="tags.retrySuggestions()">Retry</button></form>}`,
})(Fixture);
bootstrapApplication(Fixture);
