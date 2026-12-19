import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuSliderComponent } from '@neural-ui/core/slider';
import { NeuMentionComponent } from '@neural-ui/core/mention';
import { NeuPhoneInputComponent } from '@neural-ui/core/phone-input';
import { data } from './cases.ts';

class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  level = signal(10);
  note = signal('');
  phone = signal(null);
  constructor() {
    Object.assign(window, {
      events: this.events,
      state: (s) => this.mode.set(s),
      fixture: this,
      range: () => this.level.set([20, 75]),
    });
  }
}
Component({
  selector: 'main',
  imports: [NeuSliderComponent, NeuMentionComponent, NeuPhoneInputComponent],
  template: `<form><neu-slider [label]="'Nivel'" [name]="'level'" [unit]="'%'" [step]="5" [showTicks]="true" [minStepsBetweenThumbs]="2" [orientation]="mode()==='vertical'?'vertical':'horizontal'" [disabled]="mode()==='off'" [readonly]="mode()==='read'" [invalid]="mode()==='err'" [value]="level()" (valueChange)="level.set($event);events.push($event)" (touch)="events.push(['touch',$event])"/><neu-mention [label]="'Nota'" [suggestions]="data.people" [disabled]="mode()==='off'" [readonly]="mode()==='read'" [invalid]="mode()==='err'" [value]="note()" (valueChange)="note.set($event);events.push($event)" (touch)="events.push(['touch',$event])" (queryChange)="events.push(['queryChange',$event])" (suggestionSelected)="events.push(['suggestionSelected',$event])"/><neu-phone-input [name]="'phone'" [defaultRegion]="'ES'" [required]="true" [errorMessage]="'Incorrecto'" [hidden]="mode()==='hidden'" [disabled]="mode()==='off'" [readonly]="mode()==='read'" [invalid]="mode()==='err'" [value]="phone()" (valueChange)="phone.set($event);events.push($event)" (touch)="events.push(['touch',$event])"/></form>`,
})(Fixture);
bootstrapApplication(Fixture);
