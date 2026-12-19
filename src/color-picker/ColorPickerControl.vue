<script setup lang="ts">
import {
  shallowRef,
  inject,
  ref,
  computed,
  watch,
  getCurrentInstance,
  onMounted,
  onBeforeUnmount,
} from 'vue';
import { useNeuId, nextNeuId } from '../internal/id';
import { NEURAL_LOCALE } from '../foundation/locale';
import { NEU_OVERLAY_DISMISS_GUARD, allowsNeuOverlayDismissal } from '../foundation/overlay-dismiss';
import { vLiveValue } from '../internal/native-state';
import ConnectedPanel from '../internal/ConnectedPanel.vue';
import {
  type NeuColorMode,
  type NeuSrgbColor,
  clamp,
  colorsEqual,
  hslToSrgb,
  hsvToSrgb,
  oklchToSrgb,
  parseColor,
  serializeColor,
  srgbToHsl,
  srgbToHsv,
  srgbToOklch,
  wrapHue,
} from './color-utils';
type NeuColorChannel =
  'red' | 'green' | 'blue' | 'hue' | 'saturation' | 'lightness' | 'chroma' | 'alpha';

interface NeuColorChannelView {
  readonly key: NeuColorChannel;
  readonly shortLabel: string;
  readonly label: string;
  readonly value: number;
  readonly minimum: number;
  readonly maximum: number;
  readonly step: number;
}

interface NeuEyeDropperResult {
  readonly sRGBHex: string;
}

interface NeuEyeDropper {
  open(options?: { readonly signal?: AbortSignal }): Promise<NeuEyeDropperResult>;
}

type NeuEyeDropperWindow = Window & { readonly EyeDropper?: new () => NeuEyeDropper };

const DEFAULT_COLOR: NeuSrgbColor = hsvToSrgb(210, 80, 90);
const DEFAULT_COLOR_VALUE = serializeColor(DEFAULT_COLOR, 'hex', false, 210);
const props = withDefaults(
  defineProps<{
    mode?: NeuColorMode;
    showAlpha?: boolean;
    showChannels?: boolean;
    disabled?: boolean;
    readonly?: boolean;
    inputId?: string;
    ariaLabel?: string;
    ariaLabelledBy?: string;
    ariaDescribedBy?: string;
    required?: boolean;
    invalid?: boolean;
    hidden?: boolean;
    pending?: boolean;
    touched?: boolean;
    dirty?: boolean;
    errors?: readonly unknown[];
  }>(),
  {
    mode: 'hex',
    showAlpha: false,
    showChannels: false,
    disabled: false,
    readonly: false,
    inputId: '',
    ariaLabel: '',
    ariaLabelledBy: '',
    ariaDescribedBy: '',
    required: false,
    invalid: false,
    hidden: false,
    pending: false,
    touched: false,
    dirty: false,
    errors: () => [],
  },
);
const dispatch = defineEmits<{ touch: []; opened: []; closed: []; valueCommitted: [string] }>();
const host = ref<HTMLElement>();
const trigger = ref<HTMLButtonElement>();
const _id = useNeuId('neu-cp-');
const app = getCurrentInstance()!.appContext.app;
const paneId = ref('');
const spanish = inject(NEURAL_LOCALE, 'en').toLowerCase().startsWith('es');
const dismissGuard = inject(NEU_OVERLAY_DISMISS_GUARD, null);
let destroyed = false;
const value = defineModel<string>('value');
const model = shallowRef(value.value ?? DEFAULT_COLOR_VALUE);
watch(
  value,
  (v) => {
    model.value = v ?? DEFAULT_COLOR_VALUE;
  },
  { flush: 'sync' },
);
function updateValue(v: string) {
  model.value = v;
  value.value = v;
}
function text(en: string, es: string): string {
  return spanish ? es : en;
}
function channelLabel(label: string): string {
  const labels: Record<string, string> = {
    Alpha: 'Opacidad',
    Hue: 'Tono',
    Saturation: 'Saturación',
    Lightness: 'Luminosidad',
    'Perceptual lightness': 'Luminosidad perceptiva',
    Chroma: 'Croma',
    Red: 'Rojo',
    Green: 'Verde',
    Blue: 'Azul',
  };
  return text(label, labels[label] ?? label);
}
const panelId = `${_id}-panel`;
const _modes: readonly NeuColorMode[] = ['hex', 'rgb', 'hsl', 'oklch'];
const _swatches: readonly string[] = [
  '#ef4444',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#10b981',
  '#06b6d4',
  '#3b82f6',
  '#6366f1',
  '#a855f7',
  '#ec4899',
];
const _isOpen = shallowRef(false);
const _eyeDropperAvailable = shallowRef(false);
const _sampling = shallowRef(false);
const _sampleError = shallowRef(false);
const parsedValue = computed(() => parseColor(model.value ?? ''));
const _hasValue = computed(() => !!parsedValue.value);
const _color = computed(() => parsedValue.value?.color ?? DEFAULT_COLOR);
const _hueHint = shallowRef(210);
const _activeMode = shallowRef<NeuColorMode>(props.mode);
const _draft = shallowRef<string | null>(null);
watch(
  () => props.mode,
  (m) => {
    _activeMode.value = m;
  },
  { flush: 'sync' },
);
watch(
  () => [props.mode, props.showAlpha, props.showChannels],
  () => {
    _draft.value = null;
  },
  { flush: 'sync' },
);
const _textInvalid = computed(() => {
  const draft = _draft.value;
  return draft !== null && !parseColor(draft);
});
const _isDisabled = computed(() => props.disabled);
const triggerId = computed(() => props.inputId || _id);
let panelAttached = false;
let _dragging = false;
let activePointerId: number | null = null;
let activePointerTarget: HTMLElement | null = null;
let activeSample: AbortController | null = null;
let continuousStart: string | null = null;
let continuousValue: string | null = null;
let continuousConfig: {
  mode: NeuColorMode;
  showAlpha: boolean;
  showChannels: boolean;
} | null = null;
let touchSent = false;
const _hsv = computed(() => srgbToHsv(_color.value, _hueHint.value));
const _hue = computed(() => _roundedHsv.value.hue);
const _roundedHsv = computed(() => {
  const hsv = _hsv.value;
  return {
    hue: Math.round(hsv.hue),
    saturation: Math.round(hsv.saturation),
    value: Math.round(hsv.value),
  };
});
const _alphaPercent = computed(() => Math.round(_color.value.alpha * 100));
const _serializeAlpha = computed(() => props.showAlpha || _color.value.alpha < 1);
const _textValue = computed(() =>
  _hasValue.value
    ? serializeColor(_color.value, _activeMode.value, _serializeAlpha.value, _hueHint.value)
    : '',
);
const _hexValue = computed(() =>
  _hasValue.value ? serializeColor(_color.value, 'hex', _serializeAlpha.value, _hueHint.value) : '',
);
const _displayText = computed(() => _draft.value ?? _textValue.value);
const _cssColor = computed(() =>
  _hasValue.value ? serializeColor(_color.value, 'rgb', true, _hueHint.value) : 'transparent',
);
const _opaqueCss = computed(() =>
  serializeColor({ ..._color.value, alpha: 1 }, 'rgb', false, _hueHint.value),
);
const _hueCss = computed(() => `hsl(${_roundedHsv.value.hue} 100% 50%)`);
const _areaValueText = computed(() => {
  const hsv = _roundedHsv.value;
  return `${hsv.saturation} percent saturation, ${hsv.value} percent brightness`;
});
const _channelViews = computed<readonly NeuColorChannelView[]>(() => {
  const color = _color.value;
  const alpha: NeuColorChannelView = {
    key: 'alpha',
    shortLabel: 'A',
    label: 'Alpha',
    value: _alphaPercent.value,
    minimum: 0,
    maximum: 100,
    step: 1,
  };
  let channels: NeuColorChannelView[];
  if (_activeMode.value === 'hsl') {
    const hsl = srgbToHsl(color, _hueHint.value);
    channels = [
      {
        key: 'hue',
        shortLabel: 'H',
        label: 'Hue',
        value: Math.round(hsl.hue),
        minimum: 0,
        maximum: 359,
        step: 1,
      },
      {
        key: 'saturation',
        shortLabel: 'S',
        label: 'Saturation',
        value: Math.round(hsl.saturation),
        minimum: 0,
        maximum: 100,
        step: 1,
      },
      {
        key: 'lightness',
        shortLabel: 'L',
        label: 'Lightness',
        value: Math.round(hsl.lightness),
        minimum: 0,
        maximum: 100,
        step: 1,
      },
    ];
  } else if (_activeMode.value === 'oklch') {
    const oklch = srgbToOklch(color, _hueHint.value);
    channels = [
      {
        key: 'lightness',
        shortLabel: 'L',
        label: 'Perceptual lightness',
        value: Number(oklch.lightness.toFixed(3)),
        minimum: 0,
        maximum: 1,
        step: 0.01,
      },
      {
        key: 'chroma',
        shortLabel: 'C',
        label: 'Chroma',
        value: Number(oklch.chroma.toFixed(3)),
        minimum: 0,
        maximum: 0.5,
        step: 0.01,
      },
      {
        key: 'hue',
        shortLabel: 'H',
        label: 'Hue',
        value: Math.round(oklch.hue),
        minimum: 0,
        maximum: 359,
        step: 1,
      },
    ];
  } else {
    channels = [
      {
        key: 'red',
        shortLabel: 'R',
        label: 'Red',
        value: Math.round(color.red * 255),
        minimum: 0,
        maximum: 255,
        step: 1,
      },
      {
        key: 'green',
        shortLabel: 'G',
        label: 'Green',
        value: Math.round(color.green * 255),
        minimum: 0,
        maximum: 255,
        step: 1,
      },
      {
        key: 'blue',
        shortLabel: 'B',
        label: 'Blue',
        value: Math.round(color.blue * 255),
        minimum: 0,
        maximum: 255,
        step: 1,
      },
    ];
  }
  return props.showAlpha ? [...channels, alpha] : channels;
});
const _viewportMargin = 16;
function onPanelAttached(): void {
  if (destroyed || panelAttached) return;
  panelAttached = true;
  dispatch('opened');
  queueMicrotask(() => {
    if (!destroyed && _isOpen.value) {
      panelElement()?.querySelector<HTMLElement>('.neu-cp__canvas-wrap')?.focus();
    }
  });
}
function onPanelDetached(): void {
  const wasAttached = panelAttached;
  panelAttached = false;
  if (destroyed) return;
  resetPanel();
  if (wasAttached) dispatch('closed');
}
function requestOutsideDismiss(event: Event): void {
  requestDismissal('outside-pointer', event);
}
function requestEscapeDismiss(event: Event): void {
  if (!_isOpen.value || (event as KeyboardEvent).key !== 'Escape') return;
  requestDismissal('escape', event);
}
function requestDismissal(reason: 'escape' | 'outside-pointer', event: Event): void {
  if (
    !allowsNeuOverlayDismissal(dismissGuard, {
      source: 'color-picker',
      reason,
      originalEvent: event,
    })
  ) {
    return;
  }
  (event as Partial<Event>).preventDefault?.();
  closePanel();
}
function beginColorChange(): void {
  if (continuousStart === null) {
    continuousStart = model.value;
    continuousValue = model.value;
    continuousConfig = {
      mode: props.mode,
      showAlpha: props.showAlpha,
      showChannels: props.showChannels,
    };
  }
}
function finishColorChange(): void {
  const previous = continuousStart;
  const gestureValue = continuousValue;
  const gestureConfig = continuousConfig;
  continuousStart = null;
  continuousValue = null;
  continuousConfig = null;
  if (
    previous === null ||
    !gestureConfig ||
    gestureConfig.mode !== props.mode ||
    gestureConfig.showAlpha !== props.showAlpha ||
    gestureConfig.showChannels !== props.showChannels ||
    destroyed ||
    _isDisabled.value ||
    props.readonly
  ) {
    return;
  }
  const value = model.value;
  if (gestureValue !== value) return;
  if (previous !== value) dispatch('valueCommitted', value);
}
function cancelColorChange(): void {
  releasePointerCapture();
  continuousStart = null;
  continuousValue = null;
  continuousConfig = null;
}
function _canvasDown(event: PointerEvent): void {
  if (!canMutate() || _dragging) return;
  beginColorChange();
  _dragging = true;
  activePointerId = event.pointerId;
  activePointerTarget = event.currentTarget as HTMLElement;
  activePointerTarget.setPointerCapture(event.pointerId);
  _updateFromCanvas(event);
}
function _canvasDrag(event: PointerEvent): void {
  if (!_dragging || event.pointerId !== activePointerId || !canMutate()) return;
  _updateFromCanvas(event);
}
function _canvasUp(event: PointerEvent): void {
  if (!_dragging || event.pointerId !== activePointerId) return;
  finishColorChange();
  releasePointerCapture();
}
function _updateFromCanvas(event: PointerEvent): void {
  if (!gestureStillOwned()) return;
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const saturation = clamp((event.clientX - rect.left) / rect.width, 0, 1) * 100;
  const value = clamp(1 - (event.clientY - rect.top) / rect.height, 0, 1) * 100;
  const hsv = _hsv.value;
  commitColor(hsvToSrgb(hsv.hue, saturation, value, _color.value.alpha), hsv.hue);
}
function _onAreaKeydown(event: KeyboardEvent): void {
  if (!canMutate()) return;
  const hsv = _hsv.value;
  const step = event.shiftKey ? 10 : 1;
  let saturation = hsv.saturation;
  let value = hsv.value;
  switch (event.key) {
    case 'ArrowLeft':
      saturation -= step;
      break;
    case 'ArrowRight':
      saturation += step;
      break;
    case 'ArrowUp':
      value += step;
      break;
    case 'ArrowDown':
      value -= step;
      break;
    case 'Home':
      saturation = 0;
      break;
    case 'End':
      saturation = 100;
      break;
    case 'PageUp':
      value += 10;
      break;
    case 'PageDown':
      value -= 10;
      break;
    default:
      return;
  }
  event.preventDefault();
  beginColorChange();
  if (!gestureStillOwned()) return;
  commitColor(
    hsvToSrgb(hsv.hue, clamp(saturation, 0, 100), clamp(value, 0, 100), _color.value.alpha),
    hsv.hue,
  );
  finishColorChange();
}
function _toggle(): void {
  if (_isDisabled.value) return;
  if (_isOpen.value) closePanel();
  else _isOpen.value = true;
}
function _selectMode(mode: NeuColorMode): void {
  cancelColorChange();
  _draft.value = null;
  _activeMode.value = mode;
}
function _onHueChange(value: number): void {
  if (!canMutate() || !Number.isFinite(value)) return;
  beginColorChange();
  if (!gestureStillOwned()) return;
  const hsv = _hsv.value;
  const hue = wrapHue(value);
  commitColor(hsvToSrgb(hue, hsv.saturation, hsv.value, _color.value.alpha), hue);
}
function _onAlphaChange(value: number): void {
  if (!canMutate() || !Number.isFinite(value)) return;
  beginColorChange();
  if (!gestureStillOwned()) return;
  commitColor({ ..._color.value, alpha: clamp(value, 0, 1) });
}
function _pickSwatch(value: string): void {
  if (!canMutate()) return;
  beginColorChange();
  const parsed = parseColor(value);
  if (parsed) {
    commitColor(parsed.color, parsed.hueHint);
    finishColorChange();
  }
}
function _onTextChange(text: string): void {
  if (!canMutate()) return;
  if (!gestureStillOwned()) return;
  _draft.value = text;
  const parsed = parseColor(text);
  if (parsed) commitColor(parsed.color, parsed.hueHint);
}
function _onTextKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    resetDraft();
    cancelColorChange();
    return;
  }
  if (event.key === 'Enter' && !_textInvalid.value) {
    event.preventDefault();
    _draft.value = null;
    finishColorChange();
  }
}
function _onTextBlur(): void {
  _draft.value = null;
  finishColorChange();
  onBlur();
}
function _onChannelInput(channel: NeuColorChannel, text: string): void {
  if (!canMutate() || !text.trim()) return;
  if (!gestureStillOwned()) return;
  const value = Number(text);
  if (!Number.isFinite(value)) return;
  const color = _color.value;
  if (channel === 'alpha') {
    commitColor({ ...color, alpha: clamp(value / 100, 0, 1) });
    return;
  }
  if (_activeMode.value === 'hsl') {
    const hsl = srgbToHsl(color, _hueHint.value);
    const hue = channel === 'hue' ? wrapHue(value) : hsl.hue;
    const saturation = channel === 'saturation' ? clamp(value, 0, 100) : hsl.saturation;
    const lightness = channel === 'lightness' ? clamp(value, 0, 100) : hsl.lightness;
    commitColor(hslToSrgb(hue, saturation, lightness, color.alpha), hue);
    return;
  }
  if (_activeMode.value === 'oklch') {
    const oklch = srgbToOklch(color, _hueHint.value);
    const hue = channel === 'hue' ? wrapHue(value) : oklch.hue;
    const lightness = channel === 'lightness' ? clamp(value, 0, 1) : oklch.lightness;
    const chroma = channel === 'chroma' ? clamp(value, 0, 0.5) : oklch.chroma;
    commitColor(oklchToSrgb(lightness, chroma, hue, color.alpha), hue);
    return;
  }
  const key = channel as 'red' | 'green' | 'blue';
  commitColor({ ...color, [key]: clamp(value / 255, 0, 1) });
}
function _onChannelBlur(): void {
  finishColorChange();
  onBlur();
}
function onBlur(): void {
  queueMicrotask(() => {
    if (destroyed) return;
    const active = document.activeElement;
    if (host.value?.contains(active) || panelElement()?.contains(active)) return;
    markTouched();
  });
}
function focus(options?: FocusOptions): void {
  if (_isDisabled.value) return;
  host.value?.querySelector<HTMLButtonElement>('.neu-cp__trigger')?.focus(options);
}
function reset(): void {
  resetPanel();
  touchSent = false;
}
function onBoundaryFocusIn(): void {
  if (_isDisabled.value) return;
  touchSent = false;
}
function canMutate(): boolean {
  return !_isDisabled.value && !props.readonly && !destroyed;
}
function closePanel(): void {
  const document = host.value!.ownerDocument;
  const panel = panelElement();
  const restoreFocus = panel !== null && panel.contains(document.activeElement);
  resetPanel();
  if (restoreFocus) {
    queueMicrotask(() => {
      const active = document.activeElement;
      if (!destroyed && (active === document.body || panel.contains(active))) {
        focus();
      }
    });
  }
}
function panelElement(): HTMLElement | null {
  return document.getElementById(panelId);
}
function resetPanel(): void {
  _isOpen.value = false;
  resetDraft();
  cancelColorChange();
  cancelSampling();
  _sampleError.value = false;
}
function resetDraft(): void {
  _draft.value = null;
}
function commitColor(color: NeuSrgbColor, hueHint?: number): boolean {
  const previous = _color.value;
  if (hueHint !== undefined) _hueHint.value = wrapHue(hueHint);
  if (colorsEqual(previous, color)) return false;
  const value = serializeColor(
    color,
    _activeMode.value,
    props.showAlpha || color.alpha < 1,
    _hueHint.value,
  );
  updateValue(value);
  if (continuousStart !== null) continuousValue = value;
  return true;
}
function gestureStillOwned(): boolean {
  if (continuousStart === null) return true;
  const config = continuousConfig;
  if (
    continuousValue === model.value &&
    config?.mode === props.mode &&
    config.showAlpha === props.showAlpha &&
    config.showChannels === props.showChannels
  ) {
    return true;
  }
  resetDraft();
  cancelColorChange();
  return false;
}
function markTouched(): void {
  if (touchSent) return;
  touchSent = true;
  dispatch('touch');
}
function releasePointerCapture(): void {
  const pointerId = activePointerId;
  const pointerTarget = activePointerTarget;
  _dragging = false;
  activePointerId = null;
  activePointerTarget = null;
  if (pointerId !== null && pointerTarget?.hasPointerCapture?.(pointerId)) {
    pointerTarget.releasePointerCapture(pointerId);
  }
}
function cancelSampling(): void {
  activeSample?.abort();
  activeSample = null;
  _sampling.value = false;
}
async function _sampleScreenColor(): Promise<void> {
  if (!canMutate() || !_isOpen.value || activeSample) return;
  const view = document.defaultView as NeuEyeDropperWindow | null;
  const EyeDropper = view?.EyeDropper;
  if (typeof EyeDropper !== 'function') return;
  const controller = new AbortController();
  const startingValue = model.value;
  activeSample = controller;
  _sampling.value = true;
  _sampleError.value = false;
  try {
    // open() must be called synchronously from the activation gesture.
    const sample = await new EyeDropper().open({ signal: controller.signal });
    if (activeSample !== controller || !_isOpen.value || !canMutate() || model.value !== startingValue)
      return;
    const parsed = parseColor(sample.sRGBHex);
    if (!parsed) {
      _sampleError.value = true;
      return;
    }
    beginColorChange();
    commitColor({ ...parsed.color, alpha: _color.value.alpha }, parsed.hueHint);
    finishColorChange();
  } catch (error: unknown) {
    if (
      activeSample === controller &&
      !controller.signal.aborted &&
      !destroyed &&
      !(error instanceof DOMException && error.name === 'AbortError')
    )
      _sampleError.value = true;
  } finally {
    if (activeSample === controller) {
      activeSample = null;
      _sampling.value = false;
    }
  }
}
const locked = computed(() => _isDisabled.value || props.readonly);
watch(_isOpen, (active) => {
  if (active) paneId.value ||= nextNeuId(app, 'cdk-overlay-');
  else if (panelAttached) onPanelDetached();
});
onMounted(() => {
  _eyeDropperAvailable.value = typeof (window as NeuEyeDropperWindow).EyeDropper === 'function';
});
onBeforeUnmount(() => {
  destroyed = true;
  panelAttached = false;
  cancelColorChange();
  cancelSampling();
});
defineExpose({ triggerId, onBlur, focus, reset });
</script>
<template>
  <neu-color-picker
    ref="host"
    class="neu-cp"
    :class="{ 'neu-cp--open': _isOpen, 'neu-cp--disabled': _isDisabled }"
    ><button
      cdkoverlayorigin=""
      type="button"
      class="neu-cp__trigger"
      aria-haspopup="dialog"
      :id="triggerId"
      :aria-expanded="_isOpen"
      :aria-controls="_isOpen ? panelId : undefined"
      :aria-label="ariaLabel || 'Color: ' + (_textValue || text('not set', 'sin seleccionar'))"
      :aria-labelledby="ariaLabelledBy || undefined"
      :aria-describedby="ariaDescribedBy || undefined"
      :aria-required="required ? 'true' : undefined"
      :aria-invalid="invalid ? 'true' : undefined"
      :aria-readonly="readonly ? 'true' : undefined"
      :disabled="_isDisabled"
      @focus="onBoundaryFocusIn()"
      @click="_toggle()"
      @blur="onBlur()"
      ref="trigger"
      ><span class="neu-cp__swatch" :style="{ '--neu-cp-color': _cssColor }" /><span
        class="neu-cp__value-label neu-cp__hex-label"
        >{{ _hexValue }}</span
      ></button
    ><ConnectedPanel
      v-if="_isOpen && trigger"
      :origin="trigger"
      :margin="_viewportMargin"
      :gap="6"
      align="bottom"
      :pane-id="paneId"
      @outside="requestOutsideDismiss"
      @attached="onPanelAttached()"
      @keydown="requestEscapeDismiss"
      ><div
        class="neu-cp__panel"
        role="dialog"
        :id="panelId"
        :aria-label="text('Color picker', 'Selector de color')"
        @focusin="onBoundaryFocusIn()"
        ><div
          class="neu-cp__canvas-wrap"
          role="slider"
          aria-roledescription="two-dimensional color area"
          aria-valuemin="0"
          aria-valuemax="100"
          :tabindex="_isDisabled ? -1 : 0"
          :aria-label="text('Saturation and brightness', 'Saturación y brillo')"
          :aria-valuenow="_roundedHsv.saturation"
          :aria-valuetext="_areaValueText"
          :aria-disabled="_isDisabled ? 'true' : undefined"
          :aria-readonly="readonly ? 'true' : undefined"
          :style="{ 'background-color': _hueCss }"
          @keydown="_onAreaKeydown($event)"
          @blur="onBlur()"
          @pointerdown="_canvasDown($event)"
          @pointermove="_canvasDrag($event)"
          @pointerup="_canvasUp($event)"
          @pointercancel="cancelColorChange()"
          @lostpointercapture="cancelColorChange()"
          ><div
            class="neu-cp__canvas-cursor"
            :style="{ left: _roundedHsv.saturation + '%', top: 100 - _roundedHsv.value + '%' }" /></div
        ><label class="neu-cp__slider-row"
          ><span class="neu-cp__slider-label">H</span
          ><input
            type="range"
            class="neu-cp__hue-slider"
            min="0"
            max="359"
            step="1"
            v-live-value="_roundedHsv.hue"
            :disabled="locked"
            :aria-label="text('Hue', 'Tono')"
            :aria-valuetext="_roundedHsv.hue + text(' degrees', ' grados')"
            @input="_onHueChange(+($event.target as HTMLInputElement).value)"
            @change="finishColorChange()"
            @pointercancel="cancelColorChange()"
            @lostpointercapture="cancelColorChange()"
          /><span class="neu-cp__slider-value">{{ _roundedHsv.hue }}{{ '°' }}</span></label
        ><template v-if="showAlpha"
          ><label class="neu-cp__slider-row"
            ><span class="neu-cp__slider-label">A</span
            ><span class="neu-cp__alpha-track" :style="{ '--neu-cp-opaque': _opaqueCss }"
              ><input
                type="range"
                class="neu-cp__alpha-slider"
                min="0"
                max="1"
                step="0.01"
                v-live-value="_color.alpha"
                :disabled="locked"
                :aria-label="text('Alpha', 'Opacidad')"
                :aria-valuetext="_alphaPercent + ' percent opacity'"
                @input="_onAlphaChange(+($event.target as HTMLInputElement).value)"
                @change="finishColorChange()"
                @pointercancel="cancelColorChange()"
                @lostpointercapture="cancelColorChange()" /></span
            ><span class="neu-cp__slider-value">{{ _alphaPercent }}{{ '%' }}</span></label
          ></template
        ><div
          class="neu-cp__swatches"
          role="group"
          :aria-label="text('Preset colors', 'Colores predefinidos')"
          ><template v-for="swatch in _swatches" :key="swatch"
            ><button
              type="button"
              class="neu-cp__sw"
              :aria-label="'Color ' + swatch"
              :disabled="locked"
              :style="{ '--neu-cp-color': swatch }"
              @click="_pickSwatch(swatch)" /></template></div
        ><div
          class="neu-cp__mode-tabs"
          role="group"
          :aria-label="text('Color format', 'Formato de color')"
          ><template v-for="modeOption in _modes" :key="modeOption"
            ><button
              type="button"
              class="neu-cp__mode-btn"
              :aria-pressed="_activeMode === modeOption"
              :disabled="_isDisabled"
              :class="{ 'neu-cp__mode-btn--active': _activeMode === modeOption }"
              @click="_selectMode(modeOption)"
              >{{ ' ' }}{{ modeOption.toUpperCase() }}{{ ' ' }}</button
            ></template
          ></div
        ><template v-if="showChannels"
          ><div
            class="neu-cp__channels"
            role="group"
            :aria-label="_activeMode.toUpperCase() + text(' channels', ' canales')"
            ><template v-for="channel in _channelViews" :key="channel.key"
              ><label class="neu-cp__channel"
                ><span>{{ channel.shortLabel }}</span
                ><input
                  type="number"
                  inputmode="decimal"
                  :min="channel.minimum"
                  :max="channel.maximum"
                  :step="channel.step"
                  v-live-value="channel.value"
                  :disabled="_isDisabled"
                  :readonly="readonly"
                  :aria-label="channelLabel(channel.label)"
                  @focus="beginColorChange()"
                  @input="_onChannelInput(channel.key, ($event.target as HTMLInputElement).value)"
                  @change="finishColorChange()"
                  @blur="_onChannelBlur()" /></label></template></div></template
        ><div class="neu-cp__input-row"
          ><input
            class="neu-cp__text-input"
            type="text"
            spellcheck="false"
            autocomplete="off"
            v-live-value="_displayText"
            :disabled="_isDisabled"
            :readonly="readonly"
            :aria-invalid="_textInvalid ? 'true' : undefined"
            :aria-label="text('CSS colour value in ', 'Valor de color CSS en formato ') + _activeMode"
            @focus="beginColorChange()"
            @input="_onTextChange(($event.target as HTMLInputElement).value)"
            @keydown="_onTextKeydown($event)"
            @blur="_onTextBlur()" /><span
            class="neu-cp__swatch-sm"
            :style="{ '--neu-cp-color': _cssColor }" /></div
        ><template v-if="_eyeDropperAvailable"
          ><button
            type="button"
            class="neu-cp__sample-button"
            :disabled="locked || _sampling"
            :aria-busy="_sampling ? 'true' : undefined"
            @click="_sampleScreenColor()"
            >{{ ' ' }}{{ _sampling ? 'Sampling screen color…' : 'Sample screen color' }}{{ ' ' }}</button
          ></template
        ><template v-if="_sampleError"
          ><span class="neu-cp__error" role="status"
            >{{ ' ' }}{{ text('Sampling unavailable.', 'Muestreo no disponible.') }}{{ ' ' }}</span
          ></template
        ><template v-if="_textInvalid"
          ><span class="neu-cp__error" role="status"
            >{{ ' ' }}{{ text('Invalid color.', 'Color inválido.') }}{{ ' ' }}</span
          ></template
        ></div
      ></ConnectedPanel
    ></neu-color-picker
  >
</template>
<style lang="scss" src="./neu-color-picker.component.scss"></style>
