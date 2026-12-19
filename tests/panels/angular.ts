import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuPanelComponent, NeuFieldsetComponent, NeuScrollAreaComponent } from '@neural-ui/core/panel';
import { NeuTabsComponent, NeuTabPanelComponent, NeuTabLabelDirective } from '@neural-ui/core/tabs';
import { tabs } from './cases';
class Fixture {
  tabs = tabs;
  active = signal(1);
  closed = signal(false);
  mode = signal('');
  events: unknown[] = [];
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s) });
  }
}
Component({
  selector: 'main',
  imports: [
    NeuPanelComponent,
    NeuFieldsetComponent,
    NeuScrollAreaComponent,
    NeuTabsComponent,
    NeuTabPanelComponent,
    NeuTabLabelDirective,
  ],
  template: `
 <neu-panel [header]="'Panel'" [collapsible]="true" [initialCollapsed]="true" [expandLabel]="'Abrir'" [collapseLabel]="'Cerrar'" (collapsedChange)="events.push($event)">Cuerpo</neu-panel>
 <neu-fieldset [legend]="'Grupo'" [collapsible]="true" [disabled]="mode()==='off'" [collapsed]="closed()" (collapsedChange)="closed.set($event);events.push($event)"><input aria-label="Campo"/></neu-fieldset>
 <neu-tabs [tabs]="tabs" [ariaLabel]="'Paneles'" [flush]="mode()==='off'" [activeId]="active()" (activeIdChange)="active.set($event);events.push($event)" [attr.dir]="mode()==='rtl'?'rtl':'ltr'">
 <neu-tab-panel [tabId]="1">Uno</neu-tab-panel><neu-tab-panel [tabId]="'1'">Dos</neu-tab-panel>
 </neu-tabs>
 <neu-tabs [tabs]="tabs" [initialActiveId]="'1'" (activeIdChange)="events.push($event)">
 <ng-template neuTabLabel let-tab let-active="active"><b>{{active?'*':''}}{{tab.label}}</b></ng-template>
 <neu-tab-panel [tabId]="1">A</neu-tab-panel><neu-tab-panel [tabId]="'1'">B</neu-tab-panel>
 </neu-tabs>
 <neu-scroll-area [ariaLabel]="'Texto'" [maxHeight]="'70px'" [maxWidth]="'320px'" [enhanced]="mode()!=='off'" [mask]="mode()!=='off'" [variant]="'always'" [step]="20" (scrollPositionChange)="events.push($event)"><div style="width:700px;height:300px">Inicio</div></neu-scroll-area>
`,
})(Fixture);
bootstrapApplication(Fixture);
