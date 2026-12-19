import { h, createSSRApp, shallowRef, ref } from 'vue';
import * as n from '../../dist/neural.js';
import { cases } from './cases.ts';
export function fixture() {
  return createSSRApp({
    setup() {
      const state = shallowRef<any>(cases[0]),
        qr = ref(),
        events: unknown[] = [];
      const errors = [
        { controlId: 'entry', message: 'Campo' },
        {
          controlId: 'code',
          message: 'Código',
          reveal: async () => {
            events.push('reveal');
          },
        },
      ];
      if (typeof window !== 'undefined')
        Object.assign(window, { events, state: (i) => (state.value = cases[i]) });
      return () => {
        const s = state.value;
        if (s.kind === 'field')
          return [
            h(n.NeuFormErrorSummary, { errors: s.alt ? errors : [], title: 'Errores' }),
            h(
              n.NeuFormField,
              {
                size: s.size,
                id: s.id,
                forId: 'entry',
                label: 'Total',
                prefix: s.alt ? '€' : '',
                suffix: s.alt ? 'EUR' : '',
                error: s.alt ? 'Importe' : '',
                hint: 'Cifra',
              },
              ({ mergeDescribedBy }) =>
                h(n.NeuInputGroup, { size: s.size, attached: s.alt }, () => [
                  h('input', { id: 'entry', 'aria-describedby': mergeDescribedBy('help help') }),
                  h('input', { id: 'code', 'aria-label': 'Código' }),
                ]),
            ),
            h('span', { id: 'help' }, 'Precio'),
            h('div', { style: 'position:relative' }, [
              h('button', { type: 'button' }, 'Listo'),
              h('button', { type: 'button', inert: true }, 'Inactivo'),
              s.remove
                ? null
                : h(n.NeuBlockUI, {
                    blocked: s.blocked,
                    variant: s.alt ? 'dark' : 'default',
                    message: 'Espere',
                  }),
            ]),
          ];
        if (s.kind === 'status')
          return [
            h(
              n.NeuAlert,
              {
                tone: s.tone,
                title: s.label,
                variant: s.alt ? 'outline' : 'soft',
                closable: s.alt,
                closeLabel: 'Cerrar',
                icon: s.icon,
                showIcon: s.show,
                onClosed: () => events.push('closed'),
              },
              { default: () => 'Aviso', actions: () => h('span', { 'neu-alert-actions': '' }, 'Ayuda') },
            ),
            h(
              n.NeuStatsCard,
              {
                icon: s.icon,
                title: 'Balance',
                value: '34',
                label: s.label,
                trend: s.trend,
                change: s.change,
              },
              () => h('small', 'Hoy'),
            ),
            h(n.NeuEmptyState, {
              icon: s.alt ? s.icon : 'inbox',
              tone: s.tone,
              density: s.alt ? 'compact' : 'normal',
              size: s.size,
              title: 'Lista',
              description: s.label,
              actionLabel: s.alt ? 'Crear' : '',
              onAction: () => events.push('action'),
            }),
          ];
        return [
          h(
            n.NeuWatermark,
            { text: s.text, spacing: s.spacing, opacity: s.alpha, rotation: s.angle },
            () => h('div', { style: 'height:120px' }, 'Contenido'),
          ),
          h(n.NeuQrCode, {
            ref: qr,
            value: s.value,
            correction: s.correction,
            size: 160,
            errorLabel: 'Demasiado largo',
            label: 'Código',
          }),
          h('button', { type: 'button', onClick: () => events.push(qr.value.toSvg()) }, 'SVG'),
        ];
      };
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
