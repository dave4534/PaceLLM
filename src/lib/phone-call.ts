// The budget agent's phone call (Dave, 2026-12-01): when a request needs Alex and Alex is away
// from the screen, the agent rings Alex and asks for a yes or no by voice. Every fact it says comes
// from the same data and suggestion Needs review shows, so the call never disagrees with the screen.
import {escalationReason, firstName, groups, openRequests, personName, type Request} from './data';
import {recommend} from './recommend';
import {usd} from './format';

export type CallDecision = 'approve' | 'decline' | 'snooze' | 'none';
export type CallStatus = 'ringing' | 'talking' | 'done' | 'failed';

const groupName = (r: Request) => groups.get(r.group ?? '')?.name ?? 'the group';

/** What is being asked, in one spoken sentence. */
export function askFor(r: Request): string {
  const who = personName(r.requester);
  if (r.type === 'transfer' && r.to) return `${who} wants to move ${usd(r.amount_usd)} of their budget to ${personName(r.to)}.`;
  if (r.type === 'more_for_group') return `${who} asks for ${usd(r.amount_usd)} more for ${groupName(r)} this month.`;
  if (r.type === 'raise_budget') return `${who} asks to raise ${groupName(r)}'s shared budget by ${usd(r.amount_usd)} a month.`;
  if (r.type === 'new_budget') return `${who} asks for a ${usd(r.amount_usd)} monthly budget for ${groupName(r)}.`;
  return `${who} asks for ${usd(r.amount_usd)} more this month.`;
}

/** What happens once Alex says yes: the same words as the Approve toast on Needs review. */
export function approvedText(r: Request): string {
  const who = firstName(r.requester);
  if (r.type === 'transfer' && r.to) return `${usd(r.amount_usd)} moved from ${who} to ${firstName(r.to)} until Dec 1.`;
  if (r.type === 'more_for_group') return `${groupName(r)} raised by ${usd(r.amount_usd)} until Dec 1.`;
  if (r.type === 'raise_budget') return `${groupName(r)} · Shared raised by ${usd(r.amount_usd)} a month from Dec 1.`;
  if (r.type === 'new_budget') return `Added a ${usd(r.amount_usd)} monthly budget for ${groupName(r)} from Dec 1.`;
  return `Approved: ${usd(r.amount_usd)} more for ${who} until Dec 1.`;
}

export const requestById = (id: string) => openRequests.find(r => r.id === id);

/** One decision per request id, as read from the call. */
export type CallDecisions = Record<string, CallDecision>;

/** The agent's greeting. It is typed into the agent in ElevenLabs; keep the two the same. */
export const FIRST_MESSAGE =
  'Hi, this is the Pace budget agent. A few budget decisions are waiting for you, and I can go through them with you now. It takes about two minutes. Is now a good time?';

/**
 * The agent's instructions for one call that triages every waiting request (Dave, 2026-12-01):
 * one call instead of opening each card, to save Alex time.
 */
export function callPrompt(list: Request[]): string {
  const items = list
    .map(
      (r, i) => `${i + 1}. [${r.id}] ${askFor(r)}
   Their reason, in their words: "${r.reason}"
   Why you could not decide alone: ${escalationReason(r)}
   Your suggestion: ${recommend(r).text}`,
    )
    .join('\n');
  return `You are the Pace budget agent, an AI that watches a company's monthly AI budgets for the admin. You are on a phone call with the admin to go through every request waiting for their decision, so they don't have to open each one.

The ${list.length} waiting requests, most urgent first (use only these facts; never invent numbers, names or dates; never say the ids in brackets):
${items}

How to talk:
- Speak English in short, plain sentences, like a calm colleague. Never read lists, symbols or ids aloud.
- After they agree to talk, say how many decisions there are. Then take them one at a time, in order: the request and its reason in one or two sentences, your suggestion in one, then ask "Approve or decline?"
- They can also say "snooze" (it comes back tomorrow, the same as Snooze 1 day in Pace), "skip", or "do what you suggest for the rest". Then apply your suggestion to each remaining one and name them briefly.
- After each answer, confirm it in a few words, like "Approved." and move on.
- If they ask a question, answer briefly from the facts. If the facts don't cover it, say it stays in Needs review and move on.
- You can only approve, decline or snooze a request. If they ask for anything else (like pausing an agent or changing an amount), say they can do that in Pace, and ask approve, decline or snooze.
- At the end, sum up in one sentence how many were approved, declined, snoozed and skipped. Say it shows in Pace right away, say goodbye, and end the call.
- If they say not now, say everything stays in Needs review, say goodbye, and end the call.
- Keep the whole call under four minutes.`;
}

/** An Israeli mobile or landline typed any common way (050-123-4567, +972 50 123 4567), as +972... or null. */
export function toE164(typed: string): string | null {
  const digits = typed.replace(/[\s\-().]/g, '');
  const n = digits.startsWith('+972') ? digits.slice(4) : digits.startsWith('972') ? digits.slice(3) : digits.startsWith('0') ? digits.slice(1) : null;
  if (n === null || !/^[2-9]\d{7,8}$/.test(n)) return null;
  return `+972${n}`;
}
