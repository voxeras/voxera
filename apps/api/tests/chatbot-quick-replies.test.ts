import { advance, quickRepliesFor, startState } from '../src/modules/inbox-automation/chatbot-engine';
import { metaMessage } from '../../../packages/social/src/providers/meta/meta.adapter';

const flow = {
  startStepId: 'q',
  steps: [
    { id: 'q', type: 'question', text: 'What do you need?', options: [{ label: 'Pricing', next: 'end' }, { label: 'Support', next: 'end' }] },
    { id: 'end', type: 'end', text: 'Thanks!' },
  ],
} as never;
const ctx = { classify: async () => 'other', lookupContact: async () => null, timeoutMinutes: 30 };

describe('chatbot quick replies', () => {
  it('on Messenger/Instagram asks the question alone with the labels as buttons', async () => {
    const r = await advance(flow, startState('f'), null, { ...ctx, buttons: true });
    expect(r.replies).toEqual(['What do you need?']);
    expect(r.quickReplies).toEqual(['Pricing', 'Support']);
    // A tap sends the title back as text, which matches the option.
    const next = await advance(flow, r.state, 'Support', { ...ctx, buttons: true });
    expect(next.replies).toEqual(['Thanks!']);
    expect(next.state.vars.q).toBe('Support');
  });

  it('elsewhere keeps the numbered list and sends no buttons', async () => {
    const r = await advance(flow, startState('f'), null, ctx);
    expect(r.replies[0]).toContain('1. Pricing\n2. Support');
    expect(r.quickReplies).toBeUndefined();
  });

  it('falls back to number buttons when a label is too long for a button', () => {
    const step = { id: 'q', type: 'question', text: 'Pick', options: [{ label: 'Talk to someone about billing', next: null }, { label: 'Other', next: null }] } as never;
    expect(quickRepliesFor(step)).toEqual({ titles: ['1', '2'], labelsFit: false });
  });

  it('builds the Send API message with quick replies', () => {
    expect(metaMessage('Hi')).toEqual({ text: 'Hi' });
    expect(metaMessage('Pick one', ['Pricing', 'A very long option title here'])).toEqual({
      text: 'Pick one',
      quick_replies: [
        { content_type: 'text', title: 'Pricing', payload: 'VOXERA_QR_1' },
        { content_type: 'text', title: 'A very long option t', payload: 'VOXERA_QR_2' },
      ],
    });
  });
});
