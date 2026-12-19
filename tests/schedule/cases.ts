export const data = {
  items: [
    {
      id: 'one',
      title: 'Standup',
      start: Date.parse('2024-03-31T08:30:00Z'),
      end: Date.parse('2024-03-31T09:00:00Z'),
    },
    {
      id: 'two',
      title: 'Overnight',
      start: Date.parse('2024-03-31T21:30:00Z'),
      end: Date.parse('2024-04-01T04:30:00Z'),
    },
  ],
  series: [
    {
      id: 'week',
      title: 'Yoga',
      timeZone: 'Europe/Madrid',
      start: '2024-03-24T11:00',
      durationMinutes: 60,
      exceptions: ['2024-04-07'],
      overrides: [
        {
          date: '2024-04-14',
          event: {
            title: 'Extra',
            start: Date.parse('2024-04-14T11:00:00Z'),
            end: Date.parse('2024-04-14T12:00:00Z'),
          },
        },
      ],
    },
  ],
};
