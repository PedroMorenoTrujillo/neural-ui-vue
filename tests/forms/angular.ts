import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuCheckboxComponent } from '@neural-ui/core/checkbox';
import { NeuSwitchComponent } from '@neural-ui/core/switch';
import { NeuRadioGroupComponent, NeuRadioComponent } from '@neural-ui/core/radio';
import { NeuTextareaComponent } from '@neural-ui/core/textarea';
class Fixture {
  mode = signal('');
  events: unknown[] = [];
  a = signal(false);
  b = signal(false);
  c = signal('one');
  d = signal('');
  pattern = [/a+/];
  constructor() {
    Object.assign(window, {
      events: this.events,
      state: (s) => this.mode.set(s),
      write: (v) => this.d.set(v),
    });
  }
}
const common = `[disabled]="mode()==='off'" [hidden]="mode()==='hidden'" [readonly]="mode()==='read'" [required]="mode()==='err'" [pending]="mode()==='err'" [invalid]="mode()==='err'" (touch)="events.push('touch')"`;
Component({
  selector: 'main',
  imports: [
    NeuCheckboxComponent,
    NeuSwitchComponent,
    NeuRadioGroupComponent,
    NeuRadioComponent,
    NeuTextareaComponent,
  ],
  template: `
<form>
 <neu-checkbox ${common} [label]="'Uno'" [name]="'a'" [ariaLabel]="'Marca'" [tabIndex]="mode()==='mix'?-1:0" [indeterminate]="mode()==='mix'" [checked]="a()" (checkedChange)="a.set($event);events.push($event)"/>
 <neu-switch ${common} [label]="'Dos'" [name]="'b'" [checked]="b()" (checkedChange)="b.set($event);events.push($event)"/>
 <neu-radio-group ${common} [direction]="mode()==='mix'?'row':'column'" [name]="'choice'" [ariaLabel]="'Opción'" [value]="c()" (valueChange)="c.set($event);events.push($event)">
  <neu-radio [value]="'one'" [label]="'A'"/><neu-radio [value]="'two'" [label]="'B'" [disabled]="true"/><neu-radio [value]="'three'" [label]="'C'"/>
 </neu-radio-group>
 <neu-textarea ${common} [label]="'Nota'" [hint]="'Descripción'" [ariaDescribedBy]="'more more'" [name]="'note'" [autoResize]="mode()==='mix'" [rows]="2" [minLength]="1" [maxLength]="80" [pattern]="pattern" [size]="mode()==='mix'?'sm':'md'" [errorMessage]="mode()==='err'?'Error':''" [value]="d()" (valueChange)="d.set($event);events.push($event)"/>
 <p id="more">Texto</p>
</form>`,
})(Fixture);
bootstrapApplication(Fixture);
