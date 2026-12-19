import {provide,type Component,type InjectionKey} from 'vue'
export type NeuIconKey=string
export interface NeuIconRenderContext{
  readonly key:NeuIconKey
  readonly size:string|number
  readonly strokeWidth:number
  readonly label:string|null
}
export interface NeuIconRender{
  readonly component:Component
  readonly inputs?:Readonly<Record<string,unknown>>
}
export type NeuIconResolver=(context:NeuIconRenderContext)=>NeuIconRender|null
export const NEU_ICON_RESOLVER:InjectionKey<NeuIconResolver>=Symbol('NEU_ICON_RESOLVER')
export function provideNeuIconResolver(resolver:NeuIconResolver){provide(NEU_ICON_RESOLVER,resolver)}
