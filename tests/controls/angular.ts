import '@angular/compiler';
import { Component, signal, Input } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuInputComponent } from '@neural-ui/core/input';
import { NeuButtonComponent } from '@neural-ui/core/button';
import { provideNeuIconResolver } from '@neural-ui/core/foundation';
import * as cases from './cases';

class Icon {
  size = '';
}
Input()(Icon.prototype, 'size');
Component({ selector: 'test-icon', template: '<b>{{size}}</b>' })(Icon);
class Fixture {
  state = signal<any>(cases.initial);
  value = signal('');
  events: unknown[] = [];
  constructor() {
    Object.assign(window, {
      events: this.events,
      state: (name: string) => this.state.set(cases[name]),
      write: (s: string) => this.value.set(s),
    });
  }
}
Component({
  selector: 'main',
  imports: [NeuInputComponent, NeuButtonComponent],
  template: `
  @let button=state().button;
  @let input=state().input;
  <form (submit)="$event.preventDefault();events.push('submit')">
   <neu-input #field [value]="value()" (valueChange)="value.set($event);events.push($event)" (touch)="events.push('touch')"
     [label]="input.label" [name]="input.name??''" [inputId]="input.inputId??'neu-input-0'" [size]="input.size??'md'" [type]="input.type??'text'"
     [pattern]="input.pattern??[]" [minLength]="input.minLength" [maxLength]="input.maxLength" [min]="input.min" [max]="input.max"
     [icon]="input.icon??null" [iconPosition]="input.iconPosition??'left'" [startIcon]="!!input.startIcon" [endIcon]="!!input.endIcon"
     [floatingLabel]="input.floatingLabel??true" [hint]="input.hint??''" [placeholder]="input.placeholder??''" [errorMessage]="input.errorMessage??''"
     [autocomplete]="input.autocomplete??'off'" [required]="!!input.required" [disabled]="!!input.disabled" [readonly]="!!input.readonly"
     [invalid]="!!input.invalid" [errors]="input.errors??[]" [dirty]="!!input.dirty" [touched]="!!input.touched" [pending]="!!input.pending" [hidden]="!!input.hidden">
     <i neu-input-start>+</i><i neu-input-end>€</i>
   </neu-input>
   <button neu-button [tone]="button.tone??'brand'" [variant]="button.variant??'solid'" [size]="button.size??'md'"
    [disabled]="!!button.disabled" [loading]="!!button.loading" [icon]="button.icon??null" [iconPosition]="button.iconPosition??'start'"
    [ariaLabel]="button.ariaLabel??''" [iconOnly]="!!button.iconOnly" [fullWidth]="!!button.fullWidth"
    (neuClick)="events.push($event.type)">@if(!button.iconOnly){Guardar}</button>
   <button neu-button type="submit">Enviar</button>
   <button type="button" (click)="field.focus()">Focus</button>
   <button type="button" (click)="field.reset()">Reset</button>
  </form>
`,
})(Fixture);
bootstrapApplication(Fixture, {
  providers: [
    provideNeuIconResolver((ctx) =>
      ctx.key === 'provided' ? { component: Icon, inputs: { size: ctx.size } } : null,
    ),
  ],
});
