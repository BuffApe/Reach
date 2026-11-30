import type { AiConfig } from '@buffcore/modules/ai';
import { deskDecisions, deskReplies } from './ai-desk.ts';
import { welcomeSeriesFixtures, welcomeSeriesInput } from './ai-welcome.ts';
import {
  BUFFAPE_SITE_TEXT,
  BUFFAPE_UPDATE,
  buffapeReading,
} from './modules/desk/buffape-sample.ts';

/**
 * Reach's AI, by purpose (never by provider). `reach` is the class for what a business's own
 * public website says: no people's data goes in (the read takes out the site's contact details),
 * so Anthropic is cleared for it. Tests and development answer from the fixtures below
 * (`APE_AI_MODE=fixture`).
 */
export const ai: AiConfig = {
  classes: {
    flows: {
      providers: ['anthropic'],
      description:
        "The owner's own words about their business: a sentence about something to do on its own, read into a recipe from fixed lists, and what they want to tell their people with the release note they pasted, written up as an update in their own voice. It is never a person's data (an address or a phone number in it is refused).",
    },
    reach: {
      providers: ['anthropic'],
      description:
        "What a business's own public website says, read to understand the business, and what was understood from it, which is all the welcome draft is given (contact details taken out first).",
    },
    // The inbox's sort and drafts (C-022): the words of a mail someone sent the business, so the
    // class carries content. The sender's name, address, numbers and links are taken out first.
    conversations: {
      providers: ['anthropic'],
      personal: true,
      receives: ['content'],
      description:
        "An email someone sent a business (the sender's name, address, phone numbers and links taken out first), read to sort it into a fixed list of kinds, and the draft reply written from it and from what the business taught Reach. A draft only waits for a person; nothing the AI writes is sent by it.",
    },
  },
  profiles: {
    // The owner's one sentence in, a trigger and steps out, from fixed lists only (C-068).
    'flows.sentence_to_recipe': {
      runtime: 'direct',
      candidates: [{ provider: 'anthropic', model: 'claude-haiku-5-5' }],
      instructions: 'v1',
      limits: { maxOutputTokens: 400, timeoutMs: 20_000 },
    },
    // What she wants to tell people, her release note and her business's voice in, an update's subject and body out (C-013).
    'flows.write_newsletter': {
      runtime: 'direct',
      candidates: [{ provider: 'anthropic', model: 'claude-haiku-5-5' }],
      instructions: 'v1',
      limits: { maxOutputTokens: 700, timeoutMs: 20_000 },
    },
    'flows.write_welcome_series': {
      runtime: 'direct',
      candidates: [{ provider: 'anthropic', model: 'claude-haiku-5-5' }],
      instructions: 'v1',
      limits: { maxOutputTokens: 1000, timeoutMs: 20_000 },
    },
    'reach.read_website': {
      runtime: 'direct',
      candidates: [{ provider: 'anthropic', model: 'claude-haiku-5-5' }],
      instructions: 'v1',
      limits: { maxOutputTokens: 600, timeoutMs: 20_000 },
    },
    // The welcome email to herself (C-004): what was understood in, a subject and a short body out.
    'reach.welcome_draft': {
      runtime: 'direct',
      candidates: [{ provider: 'anthropic', model: 'claude-haiku-5-5' }],
      instructions: 'v1',
      limits: { maxOutputTokens: 500, timeoutMs: 20_000 },
    },
    // Sort one mail into a fixed list, with how sure (C-022): a fast, cheap model, a short typed answer.
    'conversations.decide': {
      runtime: 'direct',
      candidates: [{ provider: 'anthropic', model: 'claude-haiku-5-5' }],
      instructions: 'v1',
      limits: { maxOutputTokens: 300, timeoutMs: 20_000 },
    },
    // A draft reply from what she taught Reach and the thread (C-022). Started on the cheap model so a
    // sort and a draft together stay under a cent; a stronger one is a profile change (C-090).
    'conversations.write_reply': {
      runtime: 'direct',
      candidates: [{ provider: 'anthropic', model: 'claude-haiku-5-5' }],
      instructions: 'v1',
      limits: { maxOutputTokens: 400, timeoutMs: 30_000 },
    },
  },
  fixtures: {
    'flows.write_welcome_series': welcomeSeriesFixtures,
    // The desk's mail (`ai-desk.ts`) is answered by what it says, so the sample inbox shows look C's
    // different cards; any other mail gets the last, general answer of each purpose.
    'conversations.decide': [
      ...deskDecisions,
      {
        output: {
          kind: 'sales-lead',
          confidence: 0.92,
          why: 'Asks about 8 seats billed yearly, and how sharing works before they buy.',
          needsReply: true,
          forRef: null,
          forConfidence: 0,
          forWhy: '',
        },
        usage: { inputTokens: 700, outputTokens: 80 },
      },
    ],
    'conversations.write_reply': [
      ...deskReplies,
      {
        output: {
          draft:
            'Hi {name}, sorry for the wait. Yes: on the team plan you can share one notebook with just the two of you, and every other notebook stays private.',
          confidence: 0.9,
          usedKnown: 1,
          enough: true,
        },
        usage: { inputTokens: 1200, outputTokens: 120 },
      },
    ],
    'flows.sentence_to_recipe': [
      {
        // "When someone's trial ends without paying, email them twice, then tell me."
        output: {
          understood: true,
          event: 'trial_ended',
          steps: [
            { kind: 'wait', value: '2d' },
            { kind: 'send', value: 'trial_ended' },
            { kind: 'wait', value: '3d' },
            { kind: 'send', value: 'trial_followup' },
            { kind: 'alert', value: '' },
          ],
        },
        usage: { inputTokens: 420, outputTokens: 90 },
      },
    ],
    'flows.write_newsletter': [
      {
        when: { intent: BUFFAPE_UPDATE },
        output: {
          subject: 'Share your team email with Reach',
          body: 'Hi there, your teammates can now share the addresses your customers already know. Open Reach to see the conversations your team can answer together.',
        },
        usage: { inputTokens: 380, outputTokens: 120 },
      },
      {
        // "Tell my beta users the CSV export is live." with the release note about the export.
        output: {
          subject: 'The CSV export is live',
          body: "Hi there,\n\nSome of you asked for a way to take your notes with you, so here it is: you can now export every note as one CSV file, from Settings. Open it in any spreadsheet to back it up, search it, or move your notes somewhere else.\n\nIf anything looks off, reply to this email and I'll look into it myself.",
        },
        usage: { inputTokens: 380, outputTokens: 120 },
      },
    ],
    'reach.welcome_draft': [
      {
        when: { businessName: buffapeReading.businessName },
        output: {
          subject: 'Welcome to BuffApe',
          body: 'Your team can now answer email together in Reach. Reply here if you have a question.',
        },
        usage: { inputTokens: 250, outputTokens: 70 },
      },
      {
        output: {
          subject: 'Welcome to Lumen Notes',
          body: 'Hi, and welcome to Lumen Notes. Your notes sort themselves, so you can find anything just by asking. Reply to this email with any question and we will get back to you.',
        },
        usage: { inputTokens: 250, outputTokens: 70 },
      },
    ],
    'reach.read_website': [
      {
        when: { text: BUFFAPE_SITE_TEXT },
        output: buffapeReading,
        usage: { inputTokens: 1800, outputTokens: 220 },
      },
      {
        output: {
          businessName: 'Lumen Notes',
          line: 'Notes that sort themselves, so you find things by asking.',
          tone: 'Friendly and plain',
          questions: ['Does it work offline?', 'Can I export my notes?', 'How much does it cost?'],
        },
        usage: { inputTokens: 1800, outputTokens: 220 },
      },
    ],
  },
  testSets: {
    'flows.write_welcome_series': welcomeSeriesInput,
    'conversations.decide': {
      en: [
        {
          input: {
            language: 'en',
            to: 'hello',
            subject: '',
            text: 'Hi, we are 8 people and want the team plan billed yearly. Can two of us share one notebook before we buy?',
            kinds: [
              'sales-lead',
              'billing',
              'support',
              'angry',
              'press',
              'candidate',
              'personal',
              'notification',
              'spam',
            ],
            mates: [{ ref: 'm1', answeredThem: 1, holdsNow: 0 }],
          },
        },
      ],
    },
    'conversations.write_reply': {
      en: [
        {
          input: {
            language: 'en',
            tone: 'Friendly and plain',
            kind: 'sales-lead',
            followUp: false,
            subject: '',
            thread: [
              {
                from: 'them',
                text: 'Hi, can two of us share one notebook on the team plan before we buy?',
              },
            ],
            known: [
              { title: 'Sharing help', text: 'On the team plan you can share one notebook.' },
            ],
            memories: [],
          },
        },
      ],
    },
    'flows.sentence_to_recipe': {
      en: [
        {
          input: {
            sentence: "When someone's trial ends without paying, email them twice, then tell me.",
          },
        },
      ],
    },
    'flows.write_newsletter': {
      en: [
        {
          input: {
            intent: 'Tell my beta users the CSV export is live.',
            note: 'CSV export is live. Export every note as one file from Settings, to back it up or move it.',
            businessName: 'Lumen Notes',
            line: 'Notes that sort themselves, so you find things by asking.',
            tone: 'Friendly and plain',
            language: 'en',
            pattern: null,
          },
        },
      ],
    },
    'reach.welcome_draft': {
      en: [
        {
          input: {
            businessName: 'Lumen Notes',
            line: 'Notes that sort themselves, so you find things by asking.',
            tone: 'Friendly and plain',
            language: 'en',
          },
        },
      ],
    },
    'reach.read_website': {
      en: [
        {
          input: {
            text: 'Lumen Notes. Notes that sort themselves, so you find things by asking. Works offline. Free for your first 200 notes, then $4 a month.',
          },
        },
      ],
    },
  },
};
