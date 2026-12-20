# Neural UI Vue

[Official documentation · English](https://ui.neuralui.org/vue/v1/en) · [Documentación oficial · Español](https://ui.neuralui.org/vue/v1/es) · [Source](https://github.com/PedroMorenoTrujillo/neural-ui-vue)

**Vue 3.5 · TypeScript · MIT · 1.0.0-beta.7**

A Vue 3 component library for forms, data tables, navigation and application workflows. It includes 113 components, scoped slots, directives, CSS tokens and light and dark themes. Components use the Composition API and run without Angular or React.

The documentation URLs above are reserved for the upcoming Vue site. You can try the examples below directly in an existing Vue 3.5 application.

| Area | Components and APIs |
| --- | --- |
| Forms | Input, Checkbox, Select, Calendar, DateTimeRangeInput, FormField |
| Data | Table, TreeTable, FilterBuilder, VirtualList, SavedViews |
| Navigation | Tabs, Menu, Sidebar, CommandPalette, Breadcrumb |
| Feedback | Dialog, ConfirmPopup, ToastContainer, NotificationCenter |
| Workflows | Scheduler, Kanban, Uploader, FileManager, ImageCropper |
| Directives | `vNeuTooltip`, `vNeuPopover`, `vNeuFocusTrap`, `vNeuCopyText` |

## Install

In the directory containing your Vue application's `package.json`, install the package from npm.

```sh
npm install @neural-ui/vue
```

Vue is a peer dependency. Use a single compatible Vue 3 runtime (`^3.5.0`). Import the public stylesheet once in `src/main.ts`, before your own CSS.

```ts
import { createApp } from 'vue'
import '@neural-ui/vue/style.css'
import App from './App.vue'

createApp(App).mount('#app')
```

## Build a form

Save this as `src/App.vue`. Enter a project name, choose one or more destinations, then reset both fields. The application owns the two values. Use `v-model:value` to connect an editable value and `v-model:checked` for a checkbox.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { NeuButton, NeuInput, NeuSelect } from '@neural-ui/vue'

const project = ref('')
const cities = [
  { label: 'Madrid', value: 'madrid' },
  { label: 'Lisboa', value: 'lisboa' }
]
const selected = ref<readonly string[] | null>([])

function reset() {
  project.value = ''
  selected.value = []
}
</script>

<template>
  <form @reset.prevent="reset">
    <NeuInput label="Project" name="project" v-model:value="project" />
    <NeuSelect mode="multiple" label="Destinations" name="destinations"
      :options="cities" v-model:value="selected" />
    <output aria-live="polite">{{ project }} · {{ selected?.length ?? 0 }} selected</output>
    <NeuButton type="reset" variant="outline">Reset</NeuButton>
  </form>
</template>
```

## Sort a table and customize a cell

Each row needs a stable key. The table proposes changes through `query-change`. Assign the proposed query to update the sort state. The `cell-city` slot uses the column ID and receives the row.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { NeuTable, type NeuTableQuery } from '@neural-ui/vue'

const rows = [{ id: 1, city: 'Madrid' }, { id: 2, city: 'Lisboa' }]
const columns = [
  { id: 'city', field: 'city', header: 'City', sort: { field: 'city' } }
] as const
const rowKey = (row: (typeof rows)[number]) => row.id
const query = ref<NeuTableQuery<'city'>>({
  page: 0, pageSize: 10, sort: [], filters: null, search: ''
})
</script>

<template>
  <NeuTable :data="rows" :columns="columns" :row-key="rowKey"
    :query="query" @query-change="query = $event">
    <template #cell-city="{ row }"><strong>{{ row.city }}</strong></template>
  </NeuTable>
</template>
```

For editing and server-side queries, see the [cell editor](https://github.com/PedroMorenoTrujillo/neural-ui-vue/blob/main/tests/tableedit/vue.ts) and [typed consumer](https://github.com/PedroMorenoTrujillo/neural-ui-vue/blob/main/tests/consumer.vue).

## Themes and density

Set `data-theme="dark"` on the document element for dark mode. Set it to `light` to switch back. Apply `data-neu-density="compact"`, `comfortable` or `spacious` to a container. You can override public CSS variables inside a specific section.

```css
.orders {
  --neu-radius: 6px;
  --neu-button-background: #175d95;
  --neu-button-foreground: #ffffff;
  --neu-button-border: #175d95;
  --neu-button-background-hover: #124c7d;
}
```

For a shared palette, install the plugin before mounting the app. Each mode overrides only the tokens you set. High contrast and forced colors retain their own defaults.

```ts
import { createApp } from 'vue'
import { defineNeuPreset, provideNeuralUI } from '@neural-ui/vue'
import '@neural-ui/vue/style.css'
import App from './App.vue'

const preset = defineNeuPreset({
  name: 'product',
  light: { '--neu-primary': '#175d95' },
  dark: { '--neu-primary': '#86c8ff' }
})

createApp(App).use(provideNeuralUI({ theme: { preset } })).mount('#app')
```

The plugin sets `data-neu-preset="product"` on the document element. Pass a server-generated CSP nonce as `theme.nonce` when required. Use only trusted design values.

For SSR, pass a request-local `theme.document` if your renderer supplies one. Vue's `renderToString` alone renders the app body. In that case, set `data-neu-preset` on `<html>` in the server template and use `neuPresetCss(preset.name, preset)` from `@neural-ui/vue` to fill a `<style data-neu-preset-style="product">` in the head after the library styles. Supply the same nonce on the server and client. Hydration reuses the style element.

## Keyboard and accessibility

Give each form control a visible label. For icon-only buttons supply an `ariaLabel` that names the action. In the first example, tab to the selection control, press Enter to open it and use the arrow keys to reach an option. Test focus restoration and validation messages in your own forms, including after a reset.

## Server rendering and localization

Use a fresh application and render context for each request. Set `NEURAL_LOCALE` and `NEURAL_TIME_ZONE` with `app.provide` when you need explicit regional settings. Use the same values on the server and client.

Pass the context to `renderToString`. Preserve `context.neuInitialTime` and `context.neuInitialFormats` when present. Transfer them with your framework's safe state serializer. Provide them to the client app through `NEURAL_INITIAL_TIME` and `NEURAL_INITIAL_FORMATS` before hydration. This keeps dates and formatted strings consistent across different locale engines.

## Options and query parameters

Use `resolveNeuOptionLabel(city, 'name')` and `resolveNeuOptionValue(city, 'id')` to read the same fields as a Select configured with `optionLabel="name"` and `optionValue="id"`. Both helpers are exported from `@neural-ui/vue`.

Call `useNeuUrlState()` from `@neural-ui/vue` in setup. It shares the query across the app and uses Vue Router when installed. Without a router it reads the browser URL after mounting. `getParam('q')` returns a computed ref with the first value. Consecutive `setParam` calls share one navigation. Use `patchParams({ q: null })` to remove one filter or `clearParams()` to clear the entire query. Both preserve the fragment.

## Optional features

The default toast and notification services share state across the application. Use `useNeuToast({ scope: 'local' })` or `useNeuNotifications({ scope: 'local' })` for independent queues. PDF rendering, spreadsheet imports and barcode scanning load their engines on demand.

## Development

The reference is Neural UI Core 2.5.4 at `5488005730c9b9d8d7e54ebfab217f5d7e9ebb1f`. Angular is used by the comparison fixtures only. Chromium tests compare the rendered structure, screenshots and interactions for the recorded states. Run the following in a checkout with Node.js 22.22.3.

```sh
npm ci
npm ci --prefix tools/linker
npx playwright install chromium
npm test
npm run check:consumer
npm run check:beta
```

Report a reproducible issue with the package version, browser, expected behavior and a minimal component at [GitHub Issues](https://github.com/PedroMorenoTrujillo/neural-ui-vue/issues).

## License

MIT © Pedro Moreno Trujillo. See [LICENSE](https://github.com/PedroMorenoTrujillo/neural-ui-vue/blob/main/LICENSE) and [third-party notices](https://github.com/PedroMorenoTrujillo/neural-ui-vue/blob/main/THIRD_PARTY_NOTICES.md).
