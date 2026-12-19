import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuSectionNavDirective } from '@neural-ui/core/nav';
import { data } from './cases.ts';

class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;

  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuSectionNavDirective],
  template: `<nav #n="neuSectionNav" [neuSectionNav]="data" [sectionScrollRoot]="area" [sectionOffset]="mode()==='offset'?45:0">{{n.activeSection()}}</nav><div #area style="height:100px;overflow:auto"><section id="a" style="height:120px">A</section><section id="b" style="height:100px">B</section><section id="c" style="height:20px">C</section></div><div id="outside">Outside</div>`,
})(Fixture);
bootstrapApplication(Fixture);
