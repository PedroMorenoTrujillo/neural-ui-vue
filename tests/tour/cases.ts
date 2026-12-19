const steps = [
  { targetId: 'first', title: 'One', description: 'Go here' },
  { targetId: 'second', title: 'Two', description: 'Now here' },
];

export const data = steps;
export const extended = [...steps, { targetId: 'third', title: 'Three', description: 'Late' }];
