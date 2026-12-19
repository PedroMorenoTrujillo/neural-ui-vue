<script setup lang="ts">
import { ref, inject, onMounted, onBeforeUnmount } from 'vue';
import { NEURAL_LOCALE } from '../foundation/locale';
import { vNeuTooltip } from '../tooltip/tooltip';
import type { NeuStepperStep } from './types';
const props = withDefaults(
  defineProps<{ steps?: NeuStepperStep[]; activeStep?: number; linear?: boolean }>(),
  { steps: () => [], activeStep: 0, linear: false },
);
const dispatch = defineEmits<{ stepChange: [number] }>();
const locale = inject(NEURAL_LOCALE, 'en');
const activeLocale = ref(locale),
  isCompact = ref(false);
let observer: MutationObserver | undefined, media: MediaQueryList | undefined;
function syncSize() {
  isCompact.value = !!media?.matches;
}
onMounted(() => {
  const syncLocale = () => {
    activeLocale.value = document.documentElement.lang || locale;
  };
  syncLocale();
  observer = new MutationObserver(syncLocale);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  media = window.matchMedia('(max-width: 767px)');
  syncSize();
  media.addEventListener('change', syncSize);
});
onBeforeUnmount(() => {
  observer?.disconnect();
  media?.removeEventListener('change', syncSize);
});
const isCompleted = (i: number) => (props.steps[i]?.completed ?? false) || i < props.activeStep;
const stepTooltip = (step: NeuStepperStep) =>
  step.description ? `${step.label} - ${step.description}` : step.label;
const stepAriaLabel = (step: NeuStepperStep, index?: number) => {
  if (index === undefined) return stepTooltip(step);
  const es = activeLocale.value.toLowerCase().startsWith('es');
  return (
    stepTooltip(step) +
    (es
      ? `, paso ${index + 1} de ${props.steps.length}`
      : `, step ${index + 1} of ${props.steps.length}`) +
    (isCompleted(index) ? (es ? ', completado' : ', completed') : '')
  );
};
function goTo(i: number): void {
  const step = props.steps[i];
  if (!step || step.disabled || i === props.activeStep) return;
  if (props.linear && i > props.activeStep + 1 && !isCompleted(props.activeStep)) return;
  dispatch('stepChange', i);
}
function next(): void {
  const current = props.activeStep;
  goTo(current + 1);
}
function prev(): void {
  const current = props.activeStep;
  goTo(current - 1);
}
defineExpose({ isCompleted, stepTooltip, stepAriaLabel, goTo, next, prev });
</script>
<template>
  <neu-stepper
    ><div class="neu-stepper"
      ><div class="neu-stepper__header"
        ><template v-for="(step, i) in steps" :key="i"
          ><div
            class="neu-stepper__step"
            :class="{
              'neu-stepper__step--active': i === activeStep,
              'neu-stepper__step--completed': isCompleted(i),
              'neu-stepper__step--disabled': step.disabled,
            }"
            ><template v-if="i < steps.length - 1"
              ><div
                class="neu-stepper__connector"
                :class="{
                  'neu-stepper__connector--done': isCompleted(i) || i < activeStep,
                }" /></template
            ><button
              class="neu-stepper__step-btn"
              type="button"
              :disabled="step.disabled"
              :aria-current="i === activeStep ? 'step' : undefined"
              :aria-label="stepAriaLabel(step, i)"
              @click="goTo(i)"
              neutooltipposition="bottom"
              v-neu-tooltip="{ text: stepTooltip(step), disabled: !isCompact, position: 'bottom' }"
              ><span class="neu-stepper__indicator"
                ><template v-if="isCompleted(i)"
                  ><svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="3"
                    stroke-linecap="round"
                    aria-hidden="true"
                  >
                    <polyline points="20 6 9 17 4 12" /></svg></template
                ><template v-else>{{ ' ' }}{{ i + 1 }}{{ ' ' }}</template></span
              ><span class="neu-stepper__step-info"
                ><span class="neu-stepper__step-label">{{ step.label }}</span
                ><template v-if="step.description"
                  ><span class="neu-stepper__step-desc">{{ step.description }}</span></template
                ></span
              ></button
            ></div
          ></template
        ></div
      ><div class="neu-stepper__content"><slot /></div></div
  ></neu-stepper>
</template>
<style lang="scss" src="./neu-stepper.component.scss"></style>
