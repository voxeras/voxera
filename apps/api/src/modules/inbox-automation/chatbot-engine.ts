import type { ChatbotStep } from '@voxera/db/models/chatbot-flow.model';

/**
 * Chatbot flow engine. Pure: given a flow, the conversation's state and what the customer
 * wrote, it returns the replies to send and the next state. Sending, storage and AI calls are
 * done by the caller, which makes every path testable without a network.
 */

export interface FlowDefinition {
  steps: ChatbotStep[];
  startStepId: string;
}

export interface ChatbotState {
  flowId: string;
  /** The step waiting for the customer's answer, or null when finished. */
  stepId: string | null;
  vars: Record<string, string>;
  retries: number;
  status: 'active' | 'done' | 'handoff' | 'timeout';
  startedAt: string;
  lastAt: string;
  /** When the flow hands over to the team if the customer doesn't answer. */
  expiresAt: string | null;
  handoffReason?: string | null;
  tag?: string | null;
}

export interface EngineContext {
  classify: (text: string) => Promise<string>;
  lookupContact: (vars: Record<string, string>) => Promise<{ name?: string | null; email?: string | null } | null>;
  now?: Date;
  timeoutMinutes: number;
  /** The network shows tappable quick replies (Messenger, Instagram). */
  buttons?: boolean;
}

export interface EngineResult {
  replies: string[];
  state: ChatbotState;
  /** Quick-reply buttons for the last message, when the flow waits on a question and the network has them. */
  quickReplies?: string[];
}

/** Messenger and Instagram cut quick-reply titles at 20 characters and allow 13 of them. */
export const QUICK_REPLY_MAX_TITLE = 20;
export const QUICK_REPLY_MAX = 13;

/**
 * Buttons for a question: the option labels when they all fit, otherwise the numbers (and the
 * message keeps its numbered list). Typed answers still work either way.
 */
export function quickRepliesFor(step: Extract<ChatbotStep, { type: 'question' }>) {
  if (step.options.length > QUICK_REPLY_MAX) return { titles: [] as string[], labelsFit: false };
  const labelsFit = step.options.every((o) => o.label.trim().length > 0 && o.label.trim().length <= QUICK_REPLY_MAX_TITLE);
  return { titles: step.options.map((o, i) => (labelsFit ? o.label.trim() : String(i + 1))), labelsFit };
}

/** Steps that run without waiting for the customer. */
const MAX_AUTO_STEPS = 12;
const MAX_RETRIES = 1;

const FIELD_CHECK: Record<string, (v: string) => string | null> = {
  email: (v) => (/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(v.trim()) ? v.trim().toLowerCase() : null),
  phone: (v) => {
    const digits = v.replace(/[^\d+]/g, '');
    return digits.replace(/\D/g, '').length >= 7 && digits.replace(/\D/g, '').length <= 15 ? digits : null;
  },
  name: (v) => (v.trim().length >= 2 && v.trim().length <= 80 ? v.trim() : null),
  order: (v) => {
    const m = v.match(/[A-Za-z0-9-]{3,40}/);
    return m ? m[0] : null;
  },
  text: (v) => (v.trim() ? v.trim().slice(0, 500) : null),
};

const FIELD_RETRY: Record<string, string> = {
  email: 'That doesn’t look like an email address. Could you check it?',
  phone: 'That doesn’t look like a phone number. Could you send it with the country code?',
  name: 'Could you send your name?',
  order: 'Could you send the order number?',
  text: 'Could you write that in a message?',
};

/** Fills {name}, {email} and other collected values into a message. Unknown ones are removed. */
export function fill(text: string, vars: Record<string, string>) {
  return text.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '').replace(/\s{2,}/g, ' ').replace(/\s+([,.!?])/g, '$1').trim();
}

export function questionText(step: Extract<ChatbotStep, { type: 'question' }>, vars: Record<string, string>, buttons = false) {
  // With tappable buttons that carry the labels, the question alone reads better.
  if (buttons && quickRepliesFor(step).labelsFit) return fill(step.text, vars);
  const options = step.options.map((o, i) => `${i + 1}. ${o.label}`).join('\n');
  return `${fill(step.text, vars)}\n\n${options}\n\nReply with a number.`;
}

/** Matches "2", "2.", "option 2" or the option's text. */
export function matchOption(options: Array<{ label: string }>, answer: string) {
  const a = answer.trim().toLowerCase();
  const n = a.match(/^(?:option\s*)?(\d{1,2})\.?$/);
  if (n) {
    const i = Number(n[1]) - 1;
    return i >= 0 && i < options.length ? i : -1;
  }
  const exact = options.findIndex((o) => o.label.trim().toLowerCase() === a);
  if (exact >= 0) return exact;
  const partial = options.findIndex((o) => a.length >= 3 && o.label.toLowerCase().includes(a));
  return partial;
}

function expires(now: Date, minutes: number) {
  return new Date(now.getTime() + minutes * 60_000).toISOString();
}

export function startState(flowId: string, now = new Date()): ChatbotState {
  return { flowId, stepId: null, vars: {}, retries: 0, status: 'active', startedAt: now.toISOString(), lastAt: now.toISOString(), expiresAt: null };
}

/** Problems that would make a flow misbehave. Empty when it's fine to save. */
export function validateFlow(flow: FlowDefinition): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const s of flow.steps) {
    if (!s.id || ids.has(s.id)) errors.push(`Step ids must be unique (${s.id || 'blank'})`);
    ids.add(s.id);
  }
  if (!ids.has(flow.startStepId)) errors.push('The first step doesn’t exist');
  const refs = (s: ChatbotStep): Array<string | null> =>
    s.type === 'message' || s.type === 'collect'
      ? [s.next]
      : s.type === 'question'
        ? s.options.map((o) => o.next)
        : s.type === 'branch'
          ? [...s.routes.map((r) => r.next), s.defaultNext]
          : s.type === 'lookup'
            ? [s.foundNext, s.notFoundNext]
            : [];
  for (const s of flow.steps) {
    for (const r of refs(s)) if (r && !ids.has(r)) errors.push(`Step "${s.id}" points to a missing step "${r}"`);
    if (s.type === 'question' && (s.options.length < 2 || s.options.length > 10)) errors.push(`Question "${s.id}" needs 2 to 10 options`);
    if ((s.type === 'message' || s.type === 'question' || s.type === 'collect') && !s.text.trim()) errors.push(`Step "${s.id}" has no text`);
  }
  // Every path must reach a person or an end: no loop of steps that never waits for the customer.
  const waits = (s: ChatbotStep) => s.type === 'question' || s.type === 'collect' || s.type === 'handoff' || s.type === 'end';
  const byId = new Map(flow.steps.map((s) => [s.id, s]));
  for (const s of flow.steps) {
    const seen = new Set<string>();
    const walk = (id: string | null): boolean => {
      if (!id) return false;
      const step = byId.get(id);
      if (!step || waits(step)) return false;
      if (seen.has(id)) return true;
      seen.add(id);
      return refs(step).some(walk);
    };
    if (!waits(s) && walk(s.id)) {
      errors.push(`Steps starting at "${s.id}" loop without waiting for the customer`);
      break;
    }
  }
  return [...new Set(errors)];
}

/**
 * Advances the flow. With `answer` null the flow is starting; otherwise `answer` is the
 * customer's reply to the step in `state.stepId`.
 */
export async function advance(flow: FlowDefinition, state: ChatbotState, answer: string | null, ctx: EngineContext): Promise<EngineResult> {
  const now = ctx.now || new Date();
  const replies: string[] = [];
  let quickReplies: string[] | undefined;
  const ask = (step: Extract<ChatbotStep, { type: 'question' }>, prefix = '') => {
    replies.push(`${prefix}${questionText(step, s.vars, ctx.buttons)}`);
    if (ctx.buttons) {
      const titles = quickRepliesFor(step).titles;
      if (titles.length) quickReplies = titles;
    }
  };
  const s: ChatbotState = { ...state, vars: { ...state.vars }, lastAt: now.toISOString() };
  const byId = new Map(flow.steps.map((x) => [x.id, x]));

  const finish = (status: ChatbotState['status'], reason: string | null = null, tag: string | null = null): EngineResult => {
    s.status = status;
    s.stepId = null;
    s.expiresAt = null;
    if (reason) s.handoffReason = reason;
    if (tag) s.tag = tag;
    return { replies, state: s };
  };

  if (answer !== null) s.vars.lastMessage = answer;
  let nextId: string | null;
  if (answer === null) {
    nextId = flow.startStepId;
  } else {
    const waiting = s.stepId ? byId.get(s.stepId) : null;
    if (!waiting) return finish('handoff', 'The flow changed while the customer was in it');
    if (waiting.type === 'question') {
      const i = matchOption(waiting.options, answer);
      if (i < 0) {
        if (s.retries >= MAX_RETRIES) {
          replies.push('Let me get someone from the team to help you.');
          return finish('handoff', 'The customer’s answer didn’t match any option');
        }
        s.retries++;
        ask(waiting, 'Sorry, I didn’t catch that. ');
        s.expiresAt = expires(now, ctx.timeoutMinutes);
        return { replies, state: s, quickReplies };
      }
      s.vars[`${waiting.id}`] = waiting.options[i]!.label;
      nextId = waiting.options[i]!.next;
    } else if (waiting.type === 'collect') {
      const value = FIELD_CHECK[waiting.field]!(answer);
      if (!value) {
        if (s.retries >= MAX_RETRIES) {
          replies.push('Let me get someone from the team to help you.');
          return finish('handoff', `The customer didn’t give a valid ${waiting.field}`);
        }
        s.retries++;
        replies.push(FIELD_RETRY[waiting.field]!);
        s.expiresAt = expires(now, ctx.timeoutMinutes);
        return { replies, state: s };
      }
      s.vars[waiting.field] = value;
      nextId = waiting.next;
    } else {
      return finish('handoff', 'The flow was waiting on a step that takes no answer');
    }
    s.retries = 0;
  }

  for (let guard = 0; guard < MAX_AUTO_STEPS; guard++) {
    if (!nextId) return finish('done');
    const step = byId.get(nextId);
    if (!step) return finish('handoff', `Missing step "${nextId}"`);
    switch (step.type) {
      case 'message':
        replies.push(fill(step.text, s.vars));
        nextId = step.next;
        break;
      case 'question':
        ask(step);
        s.stepId = step.id;
        s.expiresAt = expires(now, ctx.timeoutMinutes);
        return { replies, state: s, quickReplies };
      case 'collect':
        replies.push(fill(step.text, s.vars));
        s.stepId = step.id;
        s.expiresAt = expires(now, ctx.timeoutMinutes);
        return { replies, state: s };
      case 'branch': {
        const intent = await ctx.classify(s.vars.lastMessage || '').catch(() => 'other');
        s.vars.intent = intent;
        nextId = step.routes.find((r) => r.intent === intent)?.next ?? step.defaultNext;
        break;
      }
      case 'lookup': {
        const contact = await ctx.lookupContact(s.vars).catch(() => null);
        if (contact?.name && !s.vars.name) s.vars.name = contact.name;
        if (contact?.email && !s.vars.email) s.vars.email = contact.email;
        nextId = contact ? step.foundNext : step.notFoundNext;
        break;
      }
      case 'handoff':
        if (step.text.trim()) replies.push(fill(step.text, s.vars));
        return finish('handoff', 'The flow handed over to the team', step.tag);
      case 'end':
        if (step.text.trim()) replies.push(fill(step.text, s.vars));
        return finish('done');
    }
  }
  return finish('handoff', 'The flow ran too many steps without waiting for the customer');
}

/** Does this message start the flow? */
export function triggers(trigger: { type: 'keyword' | 'new_conversation'; keywords: string[]; providers: string[] }, input: { text: string; provider: string; isNewConversation: boolean }) {
  if (trigger.providers.length && !trigger.providers.includes(input.provider)) return false;
  if (trigger.type === 'new_conversation') return input.isNewConversation;
  const text = ` ${input.text.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ')} `;
  return trigger.keywords.some((k) => {
    const kw = k.trim().toLowerCase();
    return kw && text.includes(` ${kw} `);
  });
}
