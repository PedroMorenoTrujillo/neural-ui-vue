import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuAvatarComponent } from '@neural-ui/core/avatar';
import { NeuAvatarGroupComponent } from '@neural-ui/core/avatar-group';
import { NeuBadgeComponent } from '@neural-ui/core/badge';
import { NeuButtonComponent } from '@neural-ui/core/button';
import { NeuButtonGroupComponent } from '@neural-ui/core/button-group';
import { NeuCardComponent } from '@neural-ui/core/card';
import { NeuTagComponent, NeuTagIconDirective } from '@neural-ui/core/tag';
import { NeuChipComponent } from '@neural-ui/core/chip';
import { NeuSpinnerComponent } from '@neural-ui/core/spinner';
import { NeuProgressBarComponent } from '@neural-ui/core/progress-bar';
import { NeuSkeletonComponent } from '@neural-ui/core/skeleton';
import { NeuDividerComponent } from '@neural-ui/core/divider';
import { NeuDetailListComponent, NeuDetailItemComponent } from '@neural-ui/core/detail-list';
import { NeuMeterGroupComponent } from '@neural-ui/core/meter-group';
import { cases } from './cases';
class Fixture {
  state = signal(cases[0]);
  selected = signal(false);
  events: unknown[] = [];
  constructor() {
    Object.assign(window, { events: this.events, state: (i: number) => this.state.set(cases[i]) });
  }
  change(v: boolean) {
    this.events.push(v);
    this.selected.set(v);
  }
}
Component({
  selector: 'main',
  imports: [
    NeuAvatarComponent,
    NeuAvatarGroupComponent,
    NeuBadgeComponent,
    NeuButtonComponent,
    NeuButtonGroupComponent,
    NeuCardComponent,
    NeuTagComponent,
    NeuTagIconDirective,
    NeuChipComponent,
    NeuSpinnerComponent,
    NeuProgressBarComponent,
    NeuSkeletonComponent,
    NeuDividerComponent,
    NeuDetailListComponent,
    NeuDetailItemComponent,
    NeuMeterGroupComponent,
  ],
  template: `
 @let s=state();
 @if(s.section===0){
 <neu-card [padding]="s.padding" [bordered]="s.alt" [hoverable]="s.alt" [flat]="!s.alt">
   <strong neu-card-header id="head">Equipo</strong>
   <neu-avatar-group [ariaLabel]="s.label" [ariaLabelledBy]="s.alt?'head':''">
    <neu-avatar [name]="s.name" [src]="s.src" [alt]="s.label" [size]="s.size" [shape]="s.alt?'square':'circle'" [color]="'amber'" [status]="s.alt?'away':''"/>
    <neu-avatar [name]="'Álex'"/><neu-avatar/>
   </neu-avatar-group>
   <neu-badge [dot]="s.alt" [tone]="s.alt?'success':'neutral'" [variant]="s.alt?'outline':'soft'" [pill]="!s.alt" [size]="s.alt?'sm':'md'">Activo</neu-badge>
   <neu-tag [tone]="s.alt?'info':'neutral'" [variant]="s.alt?'solid':'soft'" [rounded]="s.alt" [value]="s.alt?0:null" [ariaLabel]="s.label"><ng-template neuTagIcon><i>+</i></ng-template>Nuevo</neu-tag>
   <neu-tag [value]="'Nota'" [icon]="'other'"/>
   <neu-divider [label]="s.label" [orientation]="s.axis"/>
   <neu-detail-list [columns]="s.columns" [ariaLabel]="s.label"><div neu-detail-item [label]="'País'">España</div><div neu-detail-item [label]="s.name"><em>Sur</em></div></neu-detail-list>
   <footer neu-card-footer><neu-button-group [fluid]="s.alt" [orientation]="s.axis" [ariaLabel]="s.label" [ariaLabelledBy]="s.alt?'head':''"><button neu-button (neuClick)="events.push('ok')">Aceptar</button><button neu-button>Volver</button></neu-button-group></footer>
 </neu-card>
 <neu-chip [tone]="s.alt?'brand':'neutral'" [size]="s.alt?'sm':'md'" [selected]="selected()" [removable]="s.alt" [removeAriaLabel]="'Quitar'" [disabled]="s.disabled" (removed)="events.push('remove')" (selectedChange)="change($event)">Opción</neu-chip>
 }@else{
 <neu-spinner [tone]="s.alt?'info':'brand'" [size]="s.alt?'28px':'40px'" [color]="s.color" [animationDuration]="s.alt?'2s':'1s'" [strokeWidth]="s.alt?'2':'4'" [label]="s.label" [ariaLabel]="'Espera'"/>
 <neu-skeleton [variant]="s.variant" [height]="'24px'" [width]="s.alt?'24px':'90%'" [borderRadius]="s.alt?'8px':''"/>
 <neu-progress-bar [value]="s.amount" [size]="s.size" [tone]="s.alt?'warning':'brand'" [label]="s.label" [indeterminate]="s.disabled" [showValue]="s.show"/>
 <neu-meter-group [items]="s.items" [total]="s.total" [height]="s.alt?10:12" [rounded]="!s.alt" [showLegend]="s.show" [ariaLabel]="'Consumo'"/>
 }
`,
})(Fixture);
bootstrapApplication(Fixture);
