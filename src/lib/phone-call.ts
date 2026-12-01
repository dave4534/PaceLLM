// The budget agent's phone call (Dave, 2026-12-01): when a request needs Alex and Alex is away
// from the screen, the agent rings Alex and asks for a yes or no by voice. Every fact it says comes
// from the same data and suggestion Needs review shows, so the call never disagrees with the screen.
import {escalationReason, firstName, groups, openRequests, personName, type Request} from './data';
import {recommend} from './recommend';
import {usd} from './format';

export type CallDecision = 'approve' | 'decline' | 'none';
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

/** The agent's greeting. It is typed into the agent in ElevenLabs; keep the two the same. */
export const FIRST_MESSAGE =
  "Hi, this is the Pace budget agent. Something needs your decision, and it can't wait. Do you have thirty seconds?";

/** The agent's instructions for one call, built from one request. */
export function callPrompt(r: Request): string {
  const s = recommend(r);
  return `You are the Pace budget agent, an AI that watches a company's monthly AI budgets for the admin. You are on a phone call with the admin. You called because a request needs the admin's decision now.

The facts (use only these; never invent numbers, names or dates):
- The request: ${askFor(r)}
- Their reason, in their words: "${r.reason}"
- Why you could not decide alone: ${escalationReason(r)}
- Your suggestion: ${s.text}

How to talk:
- Speak English in short, plain sentences, like a calm colleague. Never read lists or symbols aloud.
- After they agree to talk, give the request and its reason in two sentences, then your suggestion in one, then ask: "Should I approve it, or decline it?"
- If they ask a question, answer briefly from the facts. If the facts don't cover it, say you don't know and it will be in Needs review.
- When they clearly approve or decline, repeat the decision in one sentence so they can correct you, for example "Got it, I'll approve it." Then say it will show in Pace right away, say goodbye, and end the call.
- If they say not now, or stay unsure after one follow-up, say it stays in Needs review, say goodbye, and end the call.
- Keep the whole call under two minutes.`;
}

/** A plain reading of the caller's words, used when the AI can't be reached. */
export function decisionByRules(userTurns: string[]): CallDecision {
  const said = userTurns.join(' ').toLowerCase();
  const no = /\b(decline|reject|deny|don'?t approve|do not approve|say no)\b/.test(said);
  const yes = /\b(approve|approved|go ahead|yes,? do it|accept)\b/.test(said);
  if (yes && !no) return 'approve';
  if (no && !yes) return 'decline';
  return 'none';
}
