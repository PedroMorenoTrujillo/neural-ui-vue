import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuSavedViewsComponent } from '@neural-ui/core/saved-views';
import { NeuJsonEditorComponent } from '@neural-ui/core/json-editor';
import { NeuCodeBlockComponent } from '@neural-ui/core/code-block';
import { data } from './cases.ts';

import { NEURAL_LOCALE } from '@neural-ui/core/foundation';
class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  views = signal([]);
  json = signal(data.doc);
  validate = (x) => (x['a/b~'] ? null : 'Missing key');
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  providers: [{ provide: NEURAL_LOCALE, useValue: 'es' }],
  selector: 'main',
  imports: [NeuSavedViewsComponent, NeuJsonEditorComponent, NeuCodeBlockComponent],
  template: `<neu-saved-views [value]="data.view" [views]="views()" (viewsChange)="views.set($event);events.push($event)" [shareable]="true" [disabled]="mode()==='off'" (shared)="events.push(['share',$event])" (applied)="events.push(['apply',$event])"/>
<neu-json-editor [value]="json()" (valueChange)="json.set($event);events.push($event)" [rows]="3" [readonly]="mode()==='off'" [validate]="validate" (committed)="events.push(['commit',$event])"/>
<neu-code-block [code]="json()" [language]="'json'" [wrap]="mode()==='off'" [density]="mode()?'compact':'normal'" [lang]="mode()?'Text':''" [copyLabel]="mode()?'Save':undefined"/>`,
})(Fixture);
bootstrapApplication(Fixture);
