import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuTerminalComponent } from '@neural-ui/core/terminal';
import { NeuSignaturePadComponent } from '@neural-ui/core/signature-pad';
import { NeuSplitterComponent } from '@neural-ui/core/splitter';
import { data } from './cases.ts';
import { ViewChild, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
class Fixture {
  events: unknown[] = [];
  mode = signal('');
  data = data;
  sign = signal([]);
  panes = signal(data.panes);
  change(e) {
    this.events.push(e);
    this.panes.set(e.map((size) => ({ size, min: 10 })));
  }
  pad;
  term;
  png() {
    return this.pad.toPng();
  }
  append() {
    this.term.appendOutput('Fail', 'error');
  }
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
ViewChild(NeuSignaturePadComponent)(Fixture.prototype, 'pad');
ViewChild(NeuTerminalComponent)(Fixture.prototype, 'term');
Component({
  selector: 'main',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [NeuTerminalComponent, NeuSignaturePadComponent, NeuSplitterComponent],
  template: `<neu-signature-pad [value]="sign()" (valueChange)="sign.set($event);events.push($event)" (touch)="events.push('touch')" [disabled]="mode()==='off'" [readonly]="mode()==='read'"><span neuSignatureAction>Sign</span></neu-signature-pad>
<neu-splitter style="height:80px" [panes]="panes()" [orientation]="mode()==='vertical'?'vertical':'horizontal'" (sizesChange)="change($event)" (resizeStart)="events.push(['start',$event])" (resize)="events.push(['drag',$event])"><neu-splitter-pane>A</neu-splitter-pane><neu-splitter-pane>B</neu-splitter-pane></neu-splitter>
<neu-terminal [welcomeMessage]="'Ready'" [prompt]="'>'" [disabled]="mode()==='off'" [readonly]="mode()==='read'" [output]="mode()==='clear'?[]:data.lines" [response]="mode()==='reply'?'Done':''" (commandSubmit)="events.push($event)"/>`,
})(Fixture);
bootstrapApplication(Fixture);
