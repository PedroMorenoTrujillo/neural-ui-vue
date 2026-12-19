import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuPasswordComponent } from '@neural-ui/core/password';
import { NeuInputOTPComponent } from '@neural-ui/core/input-otp';
import { NeuInputMaskComponent } from '@neural-ui/core/input-mask';
import { NeuRatingComponent } from '@neural-ui/core/rating';
import { NeuKnobComponent } from '@neural-ui/core/knob';
class Fixture {
  mode = signal('');
  pass = signal('');
  otp = signal('');
  mask = signal('');
  rating = signal(null);
  dial = signal(2);
  format = (v) => v + ' u';
  events: unknown[] = [];
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s) });
  }
}
Component({
  selector: 'main',
  imports: [
    NeuPasswordComponent,
    NeuInputOTPComponent,
    NeuInputMaskComponent,
    NeuRatingComponent,
    NeuKnobComponent,
  ],
  template: `
 <form><neu-password #pass [value]="this.pass()" [name]="'pass'" [disabled]="mode()==='off'" [hidden]="mode()==='hide'" [invalid]="mode()==='err'" [pending]="mode()==='err'" [required]="mode()==='err'" [readonly]="mode()==='read'" (valueChange)="this.pass.set($event);events.push(['pass',$event])" (touch)="events.push('touch')" [label]="'Clave'" [showStrength]="true" [floatingLabel]="mode()==='alt'" [minLength]="3" [maxLength]="40" [placeholder]="'Texto'"/>
<neu-input-otp #otp [value]="this.otp()" [name]="'otp'" [disabled]="mode()==='off'" [hidden]="mode()==='hide'" [invalid]="mode()==='err'" [pending]="mode()==='err'" [required]="mode()==='err'" [readonly]="mode()==='read'" (valueChange)="this.otp.set($event);events.push(['otp',$event])" (touch)="events.push('touch')" [length]="4" [type]="mode()==='alt'?'alphanumeric':'numeric'" (completed)="events.push(['done',$event])"/>
<neu-input-mask #mask [value]="this.mask()" [name]="'mask'" [disabled]="mode()==='off'" [hidden]="mode()==='hide'" [invalid]="mode()==='err'" [pending]="mode()==='err'" [required]="mode()==='err'" [readonly]="mode()==='read'" (valueChange)="this.mask.set($event);events.push(['mask',$event])" (touch)="events.push('touch')" [mask]="'99-AAA'" [label]="'Referencia'" [hint]="'Código'" [errorMessage]="mode()==='err'?'Error':''"/>
<neu-rating #rating [value]="this.rating()" [name]="'rating'" [disabled]="mode()==='off'" [hidden]="mode()==='hide'" [invalid]="mode()==='err'" [pending]="mode()==='err'" [required]="mode()==='err'" [readonly]="mode()==='read'" (valueChange)="this.rating.set($event);events.push(['rating',$event])" (touch)="events.push('touch')" [stars]="4" [step]="mode()==='alt'?1:0.5"/>
<neu-knob #dial [value]="this.dial()" [name]="'dial'" [disabled]="mode()==='off'" [hidden]="mode()==='hide'" [invalid]="mode()==='err'" [pending]="mode()==='err'" [required]="mode()==='err'" [readonly]="mode()==='read'" (valueChange)="this.dial.set($event);events.push(['dial',$event])" (touch)="events.push('touch')" [min]="-5" [max]="10" [step]="0.5" [label]="'Nivel'" [valueText]="format" [showValue]="mode()!=='alt'"/>
 <button type="button" (click)="pass.reset();otp.clear();mask.reset();rating.reset();dial.reset()">Reset</button></form>
`,
})(Fixture);
bootstrapApplication(Fixture);
