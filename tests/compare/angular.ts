import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  NeuCompareComponent,
  NeuCompareItemComponent,
  NeuCompareHandleComponent,
  NeuCompareIndicatorComponent,
} from '@neural-ui/core/compare';
import { NeuFilterBarComponent } from '@neural-ui/core/filter-bar';
class Fixture {
  mode = signal('');
  value = signal(undefined);
  filters = signal([
    { key: 'a', label: 'A' },
    { key: 'b', label: 'B' },
  ]);
  events: unknown[] = [];
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s) });
  }
  change(e, end) {
    this.events.push([end, e.value, e.originalEvent.type]);
    if (!end) this.value.set(e.value);
  }
  filter(next) {
    this.events.push(next);
    this.filters.update((rows) =>
      rows.map((r) => ({ ...r, active: next.some((f) => r.key === f.key) })),
    );
  }
}
Component({
  selector: 'main',
  imports: [
    NeuCompareComponent,
    NeuCompareItemComponent,
    NeuCompareHandleComponent,
    NeuCompareIndicatorComponent,
    NeuFilterBarComponent,
  ],
  template: `
 <neu-compare style="width:400px;height:180px" [attr.dir]="mode()==='rtl'?'rtl':'ltr'" [value]="value()" [defaultValue]="40" [step]="5" [min]="10" [max]="90" [orientation]="mode()==='vertical'?'vertical':'horizontal'" [slideOnHover]="mode()==='hover'" [disabled]="mode()==='disabled'" (valueChange)="change($event,false)" (valueChangeEnd)="change($event,true)">
 <neu-compare-item><div style="background:navy">A</div></neu-compare-item><neu-compare-item [position]="'after'"><div style="background:orange">B</div></neu-compare-item>
 <neu-compare-indicator/><neu-compare-handle [ariaLabel]="'Comparar'"><i>+</i></neu-compare-handle></neu-compare>
 <neu-filter-bar #filterBar [filters]="filters()" [multi]="mode()!=='single'" [clearable]="mode()!=='single'" [ariaLabel]="'Filtrar'" [clearLabel]="'Borrar'" (filterChange)="filter($event)"/>
 <button type="button" (click)="filterBar.setActive(['b'])">Elegir</button>
`,
})(Fixture);
bootstrapApplication(Fixture);
