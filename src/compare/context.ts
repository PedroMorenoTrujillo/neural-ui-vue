import type {InjectionKey,ComputedRef} from 'vue'
export interface NeuCompareValueChangeEvent{originalEvent:Event;value:number}
export const compareKey:InjectionKey<{
 props:{orientation:'horizontal'|'vertical';min:number;max:number;step:number;disabled:boolean}
 currentValue:ComputedRef<number>
 valuePercent:ComputedRef<number>
 onInputChange(event:Event):void
 onHandleKeyDown(event:KeyboardEvent):void
}>=Symbol('compare')
