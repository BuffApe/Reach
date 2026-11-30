import type { AiConfig } from '@buffcore/modules/ai';

const input = {
  business: 'Lumen Notes',
  line: 'Notes that sort themselves, so you can find them by asking.',
  tone: 'Warm and plain',
  knowledge: [],
};

export const welcomeSeriesInput = {
  en: [{ input: { ...input, language: 'en' } }],
  es: [{ input: { ...input, language: 'es' } }],
};

export const welcomeSeriesFixtures: NonNullable<AiConfig['fixtures']>[string] = [
  {
    when: { language: 'en' },
    output: {
      emails: [
        {
          subject: 'Welcome to Lumen Notes',
          body: 'Write a note the way you think. You can find it again by asking.\n\nTry jotting down something for this week.',
        },
        {
          subject: 'Ask it where you put something',
          body: 'Ask where you put a note. Lumen Notes finds it, even if you called it something else.',
        },
        {
          subject: 'Your first week with Lumen Notes',
          body: 'How is it going? If something got in the way, reply and tell me.',
        },
      ],
    },
    usage: { inputTokens: 100, outputTokens: 100 },
  },
  {
    when: { language: 'es' },
    output: {
      emails: [
        {
          subject: 'Te damos la bienvenida a Lumen Notes',
          body: 'Escribe una nota como se te ocurra. Luego puedes encontrarla con una pregunta.',
        },
        {
          subject: 'Pregunta dónde guardaste algo',
          body: 'Pregunta dónde dejaste una nota. Lumen Notes la encuentra aunque le hayas puesto otro nombre.',
        },
        {
          subject: 'Tu primera semana con Lumen Notes',
          body: '¿Cómo va? Si algo te ha frenado, responde y cuéntame.',
        },
      ],
    },
    usage: { inputTokens: 100, outputTokens: 100 },
  },
];
