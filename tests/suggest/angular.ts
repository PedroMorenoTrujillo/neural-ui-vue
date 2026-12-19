import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  NeuAutocompleteComponent,
  NeuAutocompleteItemDirective,
  NeuAutocompleteGroupDirective,
  NeuAutocompleteHeaderDirective,
  NeuAutocompleteFooterDirective,
  NeuAutocompleteLoaderDirective,
  NeuAutocompleteEmptyDirective,
  NeuAutocompleteLoadingIconDirective,
  NeuAutocompleteClearIconDirective,
  NeuAutocompleteDropdownIconDirective,
} from '@neural-ui/core/autocomplete';
import { data } from './cases.ts';

class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  value = signal(null);
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [
    NeuAutocompleteComponent,
    NeuAutocompleteItemDirective,
    NeuAutocompleteGroupDirective,
    NeuAutocompleteHeaderDirective,
    NeuAutocompleteFooterDirective,
    NeuAutocompleteLoaderDirective,
    NeuAutocompleteEmptyDirective,
    NeuAutocompleteLoadingIconDirective,
    NeuAutocompleteClearIconDirective,
    NeuAutocompleteDropdownIconDirective,
  ],
  template: `<neu-autocomplete #picker [label]="'City'" [name]="'city'" [dropdown]="true" [delay]="mode()==='delay'?80:0" [options]="mode()==='virtual'?data.many:data.options" [suggestions]="mode()==='remote'||mode()==='lazy'?data.empty:mode()==='response'||mode()==='lazyResponse'?data.options:null" [groups]="mode()==='group'?data.groups:data.empty" [virtualScroll]="mode()==='virtual'||mode().startsWith('lazy')" [lazy]="mode().startsWith('lazy')" [totalItems]="mode().startsWith('lazy')?100:0" [value]="value()" [mode]="mode()==='free'?'free-text':'strict'" [readonly]="mode()==='read'" [disabled]="mode()==='disabled'" [loading]="mode()==='loading'||mode()==='lazyResponse'" [floatingLabel]="mode()==='plain'" [errorMessage]="mode()==='error'?'Invalid':''" (valueChange)="events.push(['value',$event]);value.set($event)" (queryChange)="events.push(['query',$event])" (optionActivated)="events.push(['selected',$event.value,$event.source])" (cleared)="events.push(['clear',$event.reason])" (dropdownClick)="events.push(['dropdown',$event.query])" (touch)="events.push('touch')" (opened)="events.push('open')" (closed)="events.push('close')" (suggestionsRequest)="events.push(['request',$event])" (focusEntered)="events.push('focus')" (focusLeft)="events.push('blur')">@if(mode()==='group'||mode()==='loading'||mode().startsWith('lazy')){<ng-template neuAutocompleteItem let-entry let-index="logicalIndex"><b>{{index}}/{{entry.label}}</b></ng-template><ng-template neuAutocompleteGroup let-label="label"><strong>{{label}}</strong></ng-template><ng-template neuAutocompleteLoader let-index><em>{{index}}</em></ng-template><ng-template neuAutocompleteHeader><b>Header</b></ng-template><ng-template neuAutocompleteFooter><b>Footer</b></ng-template><ng-template neuAutocompleteEmpty><i>Empty</i></ng-template><ng-template neuAutocompleteClearIcon><i>X</i></ng-template><ng-template neuAutocompleteLoadingIcon><i>...</i></ng-template><ng-template neuAutocompleteDropdownIcon><i>+</i></ng-template>}</neu-autocomplete><button>Outside</button><button (click)="picker.reset()">Reset</button>`,
})(Fixture);
bootstrapApplication(Fixture);
