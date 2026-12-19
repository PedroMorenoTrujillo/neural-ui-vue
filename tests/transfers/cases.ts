export const data = (events, t, e) =>
  events.push([t, { ...e, originalEvent: e.originalEvent?.type ?? null }]);
