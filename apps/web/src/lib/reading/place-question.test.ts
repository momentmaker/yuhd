import { describe, expect, it } from 'vitest';
import { asksAboutPlace } from './place-question.ts';

describe('asksAboutPlace', () => {
  it.each([
    'Should I move to Lisbon?',
    'should i move?',
    'Where should I live?',
    'Where do I belong?',
    'Is Chicago the right city for me?',
    'Would living abroad suit me?',
    'I’m thinking about relocating for work',
    'Which country fits my chart',
    'Do I stay in New York or go back home?',
    'where in the world am I best suited for',
    'Is it time to leave this town?',
    'Where is home for me?',
  ])('hears a question about a place: %s', (question) => {
    expect(asksAboutPlace(question)).toBe(true);
  });

  it.each([
    '',
    'Why do I keep starting over?',
    'How do I move on from a breakup?',
    'What is my purpose in life?',
    'How do I live with uncertainty?',
    'Where is my career going?',
    'When will I feel at home with myself?',
    'Should I change jobs?',
    'Why am I so moved by music?',
  ])('lets other questions be: %s', (question) => {
    expect(asksAboutPlace(question)).toBe(false);
  });
});
