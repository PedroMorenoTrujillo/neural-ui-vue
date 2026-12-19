import { h, createSSRApp, ref, shallowRef } from 'vue';
import * as n from '../../dist/neural.js';
import { cases } from './cases.ts';
export function fixture() {
  return createSSRApp({
    setup() {
      const state = shallowRef<any>(cases[0]),
        selected = ref(false),
        events: unknown[] = [];
      if (typeof window !== 'undefined')
        Object.assign(window, { events, state: (i: number) => (state.value = cases[i]) });
      return () => {
        const s = state.value,
          alt = s.alt;
        const labelled = { ariaLabel: s.label, ariaLabelledBy: alt ? 'head' : '' };
        if (s.section === 0)
          return [
            h(
              n.NeuCard,
              { padding: s.padding, bordered: alt, hoverable: alt, flat: !alt },
              {
                header: () => h('strong', { 'neu-card-header': '', id: 'head' }, 'Equipo'),
                default: () => [
                  h(n.NeuAvatarGroup, labelled, () => [
                    h(n.NeuAvatar, {
                      name: s.name,
                      src: s.src,
                      alt: s.label,
                      size: s.size,
                      shape: alt ? 'square' : 'circle',
                      color: 'amber',
                      status: alt ? 'away' : '',
                    }),
                    h(n.NeuAvatar, { name: 'Álex' }),
                    h(n.NeuAvatar),
                  ]),
                  h(
                    n.NeuBadge,
                    {
                      dot: alt,
                      tone: alt ? 'success' : 'neutral',
                      variant: alt ? 'outline' : 'soft',
                      pill: !alt,
                      size: alt ? 'sm' : 'md',
                    },
                    () => 'Activo',
                  ),
                  h(
                    n.NeuTag,
                    {
                      tone: alt ? 'info' : 'neutral',
                      variant: alt ? 'solid' : 'soft',
                      rounded: alt,
                      value: alt ? 0 : null,
                      ariaLabel: s.label,
                    },
                    { icon: () => h('i', '+'), default: () => 'Nuevo' },
                  ),
                  h(n.NeuTag, { value: 'Nota', icon: 'other' }),
                  h(n.NeuDivider, { label: s.label, orientation: s.axis }),
                  h(n.NeuDetailList, { columns: s.columns, ariaLabel: s.label }, () => [
                    h(n.NeuDetailItem, { label: 'País' }, () => 'España'),
                    h(n.NeuDetailItem, { label: s.name }, () => h('em', 'Sur')),
                  ]),
                ],
                footer: () =>
                  h('footer', { 'neu-card-footer': '' }, [
                    h(n.NeuButtonGroup, { fluid: alt, orientation: s.axis, ...labelled }, () => [
                      h(n.NeuButton, { onNeuClick: () => events.push('ok') }, () => 'Aceptar'),
                      h(n.NeuButton, null, () => 'Volver'),
                    ]),
                  ]),
              },
            ),
            h(
              n.NeuChip,
              {
                tone: alt ? 'brand' : 'neutral',
                size: alt ? 'sm' : 'md',
                selected: selected.value,
                removable: alt,
                removeAriaLabel: 'Quitar',
                disabled: s.disabled,
                onRemoved: () => events.push('remove'),
                onSelectedChange: (v) => {
                  events.push(v);
                  selected.value = v;
                },
              },
              () => 'Opción',
            ),
          ];
        return [
          h(n.NeuSpinner, {
            tone: alt ? 'info' : 'brand',
            size: alt ? '28px' : '40px',
            color: s.color,
            animationDuration: alt ? '2s' : '1s',
            strokeWidth: alt ? '2' : '4',
            label: s.label,
            ariaLabel: 'Espera',
          }),
          h(n.NeuSkeleton, {
            variant: s.variant,
            height: '24px',
            width: alt ? '24px' : '90%',
            borderRadius: alt ? '8px' : '',
          }),
          h(n.NeuProgressBar, {
            value: s.amount,
            size: s.size,
            tone: alt ? 'warning' : 'brand',
            label: s.label,
            indeterminate: s.disabled,
            showValue: s.show,
          }),
          h(n.NeuMeterGroup, {
            items: s.items,
            total: s.total,
            height: alt ? 10 : 12,
            rounded: !alt,
            showLegend: s.show,
            ariaLabel: 'Consumo',
          }),
        ];
      };
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
