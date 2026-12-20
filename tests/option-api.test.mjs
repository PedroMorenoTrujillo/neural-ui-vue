import test from 'node:test';
import assert from 'node:assert/strict';
import * as reference from '@neural-ui/core/option-api';
import * as vue from '@neural-ui/vue';

test('all public option helpers agree with Core 2.5.4 on domain, grouped and legacy options', () => {
  const item = Object.freeze({ id: 7, name: 'Siete', profile: { label: 'VII' }, archived: true });
  const legacy = { label: 'Siete', value: 7, disabled: true, group: 'Primos' };
  const group = Object.freeze({ title: 'Primos', items: Object.freeze([item]), blocked: true });
  const config = { labelAccessor: 'title', childrenAccessor: 'items', disabledAccessor: 'blocked' };
  const key = Symbol('id');
  const cases = {
    readNeuOptionAccessor: [
      [item, 'profile.label'],
      [item, 'profile.missing'],
      [item, (r) => r.id * 2],
      [{ ...item, 'profile.label': 'literal' }, 'profile.label'],
      [{ [key]: 4 }, key],
      [Object.create({ name: 'inherited' }), 'name'],
      [null, 'id'],
      ['text', 'length'],
    ],
    resolveNeuOptionLabel: [[item, 'name'], [legacy], [null], [12]],
    resolveNeuOptionValue: [[item, 'id'], [item], [legacy], [false]],
    resolveNeuOptionDisabled: [[item, 'archived'], [legacy], [{}]],
    resolveNeuOptionGroup: [[legacy], [{ group: null }], [{ group: 4 }]],
    resolveNeuOptionGroupLabel: [
      [group, config],
      [{}, config],
    ],
    resolveNeuOptionGroupChildren: [
      [group, config],
      [{}, config],
    ],
    resolveNeuOptionGroupDisabled: [
      [group, config],
      [group, {}],
    ],
    neuOptionValuesEqual: [
      [-0, 0],
      [NaN, NaN],
      [item, item],
      [item, { ...item }],
    ],
    neuOptionsEqual: [
      [item, { ...item }, { identityAccessor: 'id', compareWith: () => false }],
      [item, { ...item }, { valueAccessor: 'name', compareWith: (x, y) => x === y }],
      [legacy, { ...legacy }],
      [item, { ...item }],
    ],
    serializeNeuOptionValue: [true, false, '', 0, 4n, null, undefined, {}, item].map((v) => [v]),
    deserializeNeuOptionValue: ['true', 'false', '0', '-0.7', '2e3', '1abc', '', 'Siete'].map((v) => [
      v,
    ]),
  };
  assert.deepEqual(Object.keys(cases).sort(), Object.keys(reference).sort());
  for (const [name, inputs] of Object.entries(cases)) {
    assert.equal(typeof vue[name], 'function', name);
    for (const args of inputs) assert.deepEqual(vue[name](...args), reference[name](...args), name);
  }
  assert.equal(vue.resolveNeuOptionValue(item), item);
  assert.equal(vue.resolveNeuOptionGroupChildren(group, config), group.items);
});
