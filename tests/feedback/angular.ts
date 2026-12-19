import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  NeuFormFieldComponent,
  NeuFormErrorSummaryComponent,
  NeuInputGroupComponent,
} from '@neural-ui/core/form-field';
import { NeuAlertComponent } from '@neural-ui/core/alert';
import { NeuStatsCardComponent } from '@neural-ui/core/stats-card';
import { NeuEmptyStateComponent } from '@neural-ui/core/empty-state';
import { NeuBlockUIComponent } from '@neural-ui/core/block-ui';
import { NeuWatermarkComponent } from '@neural-ui/core/watermark';
import { NeuQrCodeComponent } from '@neural-ui/core/qr-code';
import { cases } from './cases';
class Fixture {
  state = signal(cases[0]);
  events: unknown[] = [];
  errors = [
    { controlId: 'entry', message: 'Campo' },
    {
      controlId: 'code',
      message: 'Código',
      reveal: async () => {
        this.events.push('reveal');
      },
    },
  ];
  constructor() {
    Object.assign(window, { events: this.events, state: (i) => this.state.set(cases[i]) });
  }
}
Component({
  selector: 'main',
  imports: [
    NeuFormFieldComponent,
    NeuFormErrorSummaryComponent,
    NeuInputGroupComponent,
    NeuAlertComponent,
    NeuStatsCardComponent,
    NeuEmptyStateComponent,
    NeuBlockUIComponent,
    NeuWatermarkComponent,
    NeuQrCodeComponent,
  ],
  template: `
 @let s=state();
 @if(s.kind==='field'){
 <neu-form-error-summary [errors]="s.alt?errors:[]" [title]="'Errores'"/>
 <neu-form-field #field="neuFormField" [size]="s.size" [id]="s.id" [forId]="'entry'" [label]="'Total'" [prefix]="s.alt?'€':''" [suffix]="s.alt?'EUR':''" [error]="s.alt?'Importe':''" [hint]="'Cifra'">
   <neu-input-group [size]="s.size" [attached]="s.alt"><input id="entry" [attr.aria-describedby]="field.mergeDescribedBy('help help')"/><input id="code" aria-label="Código"/></neu-input-group>
 </neu-form-field><span id="help">Precio</span>
 <div style="position:relative"><button type="button">Listo</button><button type="button" inert>Inactivo</button>
 @if(!s.remove){<neu-block-ui [variant]="s.alt?'dark':'default'" [message]="'Espere'" [blocked]="s.blocked"/>}</div>
 }@else if(s.kind==='status'){
 <neu-alert [tone]="s.tone" [title]="s.label" [variant]="s.alt?'outline':'soft'" [closable]="s.alt" [closeLabel]="'Cerrar'" [icon]="s.icon" [showIcon]="s.show" (closed)="events.push('closed')">Aviso<span neu-alert-actions>Ayuda</span></neu-alert>
 <neu-stats-card [icon]="s.icon" [title]="'Balance'" [value]="'34'" [label]="s.label" [trend]="s.trend" [change]="s.change"><small>Hoy</small></neu-stats-card>
 <neu-empty-state [icon]="s.alt?s.icon:'inbox'" [tone]="s.tone" [density]="s.alt?'compact':'normal'" [size]="s.size" [title]="'Lista'" [description]="s.label" [actionLabel]="s.alt?'Crear':''" (action)="events.push('action')"/>
 }@else{
 <neu-watermark [text]="s.text" [spacing]="s.spacing" [opacity]="s.alpha" [rotation]="s.angle"><div style="height:120px">Contenido</div></neu-watermark>
 <neu-qr-code #qr [value]="s.value" [correction]="s.correction" [size]="160" [errorLabel]="'Demasiado largo'" [label]="'Código'"/>
 <button type="button" (click)="events.push(qr.toSvg())">SVG</button>
 }
`,
})(Fixture);
bootstrapApplication(Fixture);
