import '@angular/compiler';
import { Component } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { NeuTreeTableComponent } from '@neural-ui/core/tree-table';
import { options } from './data';
class Fixture { options = options; }
Component({
  selector: 'main',
  imports: [NeuTreeTableComponent],
  template: `<neu-tree-table [data]="options.data" [columns]="options.columns" [rowKey]="options.rowKey" [hierarchy]="options.hierarchy" [hierarchyOptions]="options.hierarchyOptions" [virtualizationOptions]="options.virtualizationOptions" />`,
})(Fixture);
bootstrapApplication(Fixture);
