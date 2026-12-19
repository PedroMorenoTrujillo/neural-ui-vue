import '@angular/compiler';
import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuUploaderComponent } from '@neural-ui/core/uploader';

class Fixture {
  events: unknown[] = [];
  mode = signal('');

  names = (fs) => fs.map((f) => f.name);
  codes = (es) => es.map((e) => e.code);
  upload = ({ offset, data, file, last, signal }) =>
    new Promise((resolve, reject) => {
      window.events.push(['chunk', file.name, offset, data.size, last]);
      window.reply = (ok) => (ok ? resolve() : reject(new Error('interrupted')));
      signal.addEventListener('abort', () => {
        window.events.push(['abort', file.name, offset]);
        reject(new Error('abort'));
      });
    });
  constructor() {
    Object.assign(window, { events: this.events, state: (s) => this.mode.set(s), fixture: this });
  }
}
Component({
  selector: 'main',
  imports: [NeuUploaderComponent],
  template: `<neu-uploader #u [label]="'Document'" [hint]="'Plain text'" [maxFiles]="2" [maxFileSize]="10" [accept]="'.txt'" [multiple]="mode()!=='picker'" [dropzone]="mode()!=='picker'" [disabled]="mode()==='disabled'" [readonly]="mode()==='readonly'" [progress]="mode()==='progress'?40:null" [chunkSize]="3" [uploadChunk]="mode()==='upload'?upload:undefined" [previewTemplate]="preview" (filesSelected)="events.push(['selected',names($event)])" (valueChange)="events.push(['value',names($event)])" (fileRemoved)="events.push(['removed',$event.name])" (filesRejected)="events.push(['rejected',codes($event)])" (touch)="events.push(['touch'])" (cleared)="events.push(['clear'])" (fileRetry)="events.push(['retry',$event.id])" (uploaded)="events.push(['uploaded',$event.name])"/><ng-template #preview let-item><b>{{item.name}}</b></ng-template><button (click)="u.reset()">Reset</button>`,
})(Fixture);
bootstrapApplication(Fixture);
