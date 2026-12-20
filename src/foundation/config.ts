import type { Plugin } from 'vue';
import { NEURAL_LOCALE } from './locale';
import { NEURAL_NOW, NEURAL_TIME_ZONE, type NeuNow } from './temporal';
import { installPreset, type NeuPresetDefinition } from './preset';

export interface NeuralUIThemeConfig {
  preset?: NeuPresetDefinition;
  /** CSP nonce for the generated style, when required by the host. */
  nonce?: string;
  /** Supply a request-local document for SSR or the owner document of an iframe. */
  document?: Document;
}

export interface NeuralUIConfig {
  locale?: string;
  timeZone?: string;
  now?: NeuNow;
  theme?: NeuralUIThemeConfig;
}

/** Install with app.use(provideNeuralUI(config)) before mounting or hydrating. */
export function provideNeuralUI(config: NeuralUIConfig = {}): Plugin {
  return {
    install(app) {
      if (config.locale) app.provide(NEURAL_LOCALE, config.locale);
      if (config.timeZone) app.provide(NEURAL_TIME_ZONE, config.timeZone);
      if (config.now) app.provide(NEURAL_NOW, config.now);
      const theme = config.theme;
      if (!theme?.preset) return;
      const doc = theme.document ?? (typeof document === 'undefined' ? undefined : document);
      if (doc) theme.preset[installPreset](doc, theme.nonce ?? null);
    },
  };
}
