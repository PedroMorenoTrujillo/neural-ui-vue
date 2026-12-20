import type {InjectionKey} from 'vue'
export type NeuTabKey=string|number
export interface NeuTab<K extends NeuTabKey=NeuTabKey>{readonly id:K;readonly label:string;readonly badge?:string;readonly disabled?:boolean}
export const tabsKey:InjectionKey<{isTabActive(id:NeuTabKey):boolean;tabButtonId(id:NeuTabKey):string;tabPanelId(id:NeuTabKey):string}>=Symbol('tabs')

/** Slot props for the label of a tab. */
export interface NeuTabLabelContext<T extends NeuTab = NeuTab> {
  readonly tab: T
  readonly active: boolean
}
