import { h } from 'vue';
import type { NeuTooltipOptions, NeuTooltipTemplate } from '@neural-ui/vue';
import { NeuSelect, NeuTable, type NeuTableQuery } from '@neural-ui/vue';
import '@neural-ui/vue/style.css';

const query: NeuTableQuery<'city'> = {
  page: 0, pageSize: 10, sort: [], filters: null, search: ''
};
export { NeuSelect, NeuTable, query };

import { createSSRApp } from 'vue';
import {
  defineNeuPreset, provideNeuralUI, neuPresetCss,
  type NeuTokenName, type NeuTone, type NeuDensity, type NeuVariant,
  type NeuPresetDefinition, type NeuPresetTokens, type NeuralUIConfig,
} from '@neural-ui/vue';

const preset = defineNeuPreset({
  name: 'product',
  light: { '--neu-primary': '#175d95', '--neu-radius': 0 },
  dark: { '--neu-primary': '#86c8ff' },
});
const literal: '#175d95' = preset.light['--neu-primary'];
const config: NeuralUIConfig = { theme: { preset }, locale: 'es', timeZone: 'Europe/Madrid' };
createSSRApp({}).use(provideNeuralUI(config));
neuPresetCss(preset.name, preset);
const declared: NeuPresetTokens = { '--neu-text': 'black' };
defineNeuPreset({ name: 'base', light: declared });
const visual: [NeuTokenName, NeuTone, NeuDensity, NeuVariant] = ['--neu-text', 'brand', 'normal', 'outline'];
const typed: NeuPresetDefinition = preset;
// @ts-expect-error unknown token, even next to a valid override
defineNeuPreset({ name: 'bad', light: { '--neu-text': 'black', '--neu-unknown': 'red' } });
// @ts-expect-error component-internal token
defineNeuPreset({ name: 'bad', dark: { '--neu-cp-color': 'red' } });
// @ts-expect-error registration requires a defined preset
provideNeuralUI({ theme: { preset: { name: 'raw', light: {} } } });

import {
  resolveNeuOptionLabel, resolveNeuOptionValue,
  type NeuOptionAccessor, type NeuOptionGroupConfig, type NeuSelectionValue,
  type NeuUrlState, type NeuTabLabelContext, type NeuToggleOption, type NeuModalInitialFocus,
} from '@neural-ui/vue';

type City = { id: number; details: { name: string } };
const city = { id: 1, details: { name: 'Madrid' } };
const cityName: NeuOptionAccessor<City> = 'details.name';
const cityOptions: NeuToggleOption<number>[] = [{
  label: resolveNeuOptionLabel(city, cityName),
  value: resolveNeuOptionValue<City, number>(city, 'id'),
}];
const cityIds: NeuSelectionValue<number, 'multiple'> = [cityOptions[0].value];
const group: NeuOptionGroupConfig<City, { name: string; cities: City[] }> = {
  labelAccessor: 'name', childrenAccessor: 'cities',
};
// @ts-expect-error invalid option root
const missing: NeuOptionAccessor<City> = 'address.street';
const tabLabel: NeuTabLabelContext = { tab: { id: 1, label: 'Madrid' }, active: true };
const focus: NeuModalInitialFocus = '#city';
function useSearch(state: NeuUrlState) {
  const search: string | null = state.getParam('q').value;
  state.patchParams({ q: search });
  // @ts-expect-error clearParams only accepts a history flag
  state.clearParams(['q']);
}

const hint: NeuTooltipTemplate = () => h('strong', 'Details');
const hints: NeuTooltipOptions[] = [
  'Details',
  { text: 'Details', disabled: false },
  { template: hint, position: 'right' },
  // @ts-expect-error A template must return Vue nodes, not be a raw HTML string.
  { template: '<strong>Details</strong>' },
  // @ts-expect-error Either text or template is required.
  { position: 'left' },
];
void hints;
