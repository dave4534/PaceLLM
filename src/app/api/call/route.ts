import Anthropic from '@anthropic-ai/sdk';
import {zodOutputFormat} from '@anthropic-ai/sdk/helpers/zod';
import {z} from 'zod';
import {askFor, callPrompt, requestById, toE164, type CallDecisions, type CallExtras, type CallStatus} from '@/lib/phone-call';
import type {Request as BudgetRequest} from '@/lib/data';
import {recommend} from '@/lib/recommend';

// The budget agent's phone call: one call that goes through every request waiting for Alex.
// ElevenLabs runs the voice conversation over a phone number; Pace only starts the call and reads
// how it went. Keys live in Vercel's environment variables, never in the repo:
//   ELEVENLABS_API_KEY, ELEVENLABS_AGENT_ID, ELEVENLABS_PHONE_NUMBER_ID  the call service
//   CALL_KEY  a password; calls only start from a browser opened once with ?call=<it>,
//             so a number typed on the public site can't place a real call
// The number to ring is typed in the Call agent dialog and is never stored on the server.
const XI = process.env.ELEVENLABS_API_BASE ?? 'https://api.elevenlabs.io/v1/convai';
// Values are trimmed, since a pasted key often carries a space or line break.
const env = () => ({
  apiKey: process.env.ELEVENLABS_API_KEY?.trim(),
  agentId: process.env.ELEVENLABS_AGENT_ID?.trim(),
  numberId: process.env.ELEVENLABS_PHONE_NUMBER_ID?.trim(),
  key: process.env.CALL_KEY?.trim(),
});

// One call a minute at most, so a double press can't ring twice.
let lastCall = 0;

/** Start a call about the waiting requests. */
export async function POST(req: Request) {
  const {requestIds, key, phone} = (await req.json()) as {requestIds?: string[]; key?: string; phone?: string};
  const e = env();
  if (!e.apiKey || !e.agentId || !e.numberId || !e.key) {
    return Response.json({error: 'Phone calls are not connected yet.'}, {status: 503});
  }
  if (key !== e.key) return Response.json({error: 'Phone calls are off on this link.'}, {status: 403});
  const to = toE164(phone ?? '');
  if (!to) return Response.json({error: 'Enter an Israeli phone number.'}, {status: 400});
  const list = (requestIds ?? []).map(requestById).filter((r): r is BudgetRequest => Boolean(r)).slice(0, 12);
  if (!list.length) return Response.json({error: 'Nothing needs your decision.'}, {status: 404});
  if (Date.now() - lastCall < 60_000) return Response.json({error: 'A call started less than a minute ago.'}, {status: 429});
  lastCall = Date.now();

  const res = await fetch(`${XI}/twilio/outbound-call`, {
    method: 'POST',
    headers: {'xi-api-key': e.apiKey, 'content-type': 'application/json'},
    body: JSON.stringify({
      agent_id: e.agentId,
      agent_phone_number_id: e.numberId,
      to_number: to,
      // The greeting is set on the agent itself (ElevenLabs allows overriding the prompt, not it).
      conversation_initiation_client_data: {conversation_config_override: {agent: {prompt: {prompt: callPrompt(list)}}}},
    }),
  }).catch((error: unknown) => {
    // A malformed key throws here instead of returning an error response.
    console.error('call start', error instanceof Error ? error.message : error);
    return null;
  });
  const body = (await res?.json().catch(() => ({}))) as {success?: boolean; conversation_id?: string} | undefined;
  if (!res?.ok || !body?.success || !body.conversation_id) {
    console.error('call start', res?.status, JSON.stringify(body ?? {}).slice(0, 400));
    lastCall = 0;
    return Response.json({error: "The call didn't start. Check the call service settings."}, {status: 502});
  }
  return Response.json({conversationId: body.conversation_id});
}

type Line = {role: string; message?: string | null};
type Conversation = {status?: string; transcript?: Line[]};

const Verdicts = z.object({
  decisions: z.array(
    z.object({
      id: z.string(),
      decision: z.enum(['approve', 'decline', 'snooze', 'none']),
      approvedAmountUsd: z.number().nullable(),
      snoozeDays: z.number().nullable(),
    }),
  ),
  callbackMinutes: z.number().nullable(),
  slack: z.array(z.object({to: z.string(), text: z.string()})),
  followUps: z.array(z.string()),
});

type Read = {decisions: CallDecisions; extras: CallExtras};

/** What the admin decided for each request, and anything else they asked for, read from the transcript. */
async function decide(lines: Line[], ids: string[]): Promise<Read> {
  const none = Object.fromEntries(ids.map(id => [id, 'none'])) as CallDecisions;
  const extras: CallExtras = {amounts: {}, snoozeDays: {}, callbackMinutes: null, slack: [], followUps: []};
  const list = ids.map(requestById).filter((r): r is BudgetRequest => Boolean(r));
  if (!lines.some(l => l.role === 'user' && l.message) || !process.env.ANTHROPIC_API_KEY || !list.length) return {decisions: none, extras};
  try {
    const client = new Anthropic();
    const transcript = lines.filter(l => l.message).map(l => `${l.role === 'agent' ? 'Agent' : 'Admin'}: ${l.message}`).join('\n');
    const response = await client.messages.parse({
      model: 'claude-opus-5-5',
      max_tokens: 3000,
      system: `You read the transcript of a phone call where a budget agent goes through waiting requests with an admin, one at a time. The requests, in the order the agent was told to take them (amounts in USD):
${list.map(r => `[${r.id}] ${askFor(r)} Agent's suggestion: ${recommend(r).text}`).join('\n')}

The call may be in English or Hebrew.

For each request id return:
- decision: "approve", "decline" or "snooze" only when the admin clearly gave that as their final answer (a later change of mind wins; "do what you suggest for the rest" means the agent's suggestion for each remaining one, as the agent confirmed it). Otherwise "none".
- approvedAmountUsd: only when approved for a smaller amount than asked, that amount; otherwise null. Never more than asked.
- snoozeDays: for a snooze, the days they named (a week is 7), else 1; null when not snoozed.
Also return:
- callbackMinutes: if the admin asked to be called back later, minutes from the end of the call (1 to 120); otherwise null.
- slack: Slack messages the admin confirmed sending, each with the recipient's name in English letters and the final text in the language it was said.
- followUps: short to-dos in English, in a few plain words each, for things the admin asked for that the agent said it can't do on the phone (like "Pause the ticket triage agent"). Empty when none.`,
      messages: [{role: 'user', content: transcript}],
      output_config: {effort: 'low', format: zodOutputFormat(Verdicts)},
    });
    const out = response.parsed_output;
    for (const d of out?.decisions ?? []) {
      if (!(d.id in none)) continue;
      none[d.id] = d.decision;
      const asked = requestById(d.id)?.amount_usd ?? 0;
      if (d.decision === 'approve' && d.approvedAmountUsd && d.approvedAmountUsd > 0 && d.approvedAmountUsd < asked) extras.amounts[d.id] = Math.round(d.approvedAmountUsd);
      if (d.decision === 'snooze') extras.snoozeDays[d.id] = Math.min(30, Math.max(1, Math.round(d.snoozeDays ?? 1)));
    }
    const m = out?.callbackMinutes;
    extras.callbackMinutes = m && m > 0 ? Math.min(120, Math.max(1, Math.round(m))) : null;
    extras.slack = (out?.slack ?? []).filter(x => x.to && x.text).slice(0, 5);
    extras.followUps = (out?.followUps ?? []).filter(Boolean).slice(0, 5);
    return {decisions: none, extras};
  } catch (error) {
    console.error('call decide', error instanceof Anthropic.APIError ? `${error.status} ${error.message}` : error);
    return {decisions: none, extras};
  }
}

/** How the call is going, and once it ends, what the admin decided. */
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const e = env();
  // The dialog asks whether calls are connected.
  if (params.has('info')) return Response.json({ready: Boolean(e.apiKey && e.agentId && e.numberId && e.key)});
  const id = params.get('id') ?? '';
  const ids = (params.get('requests') ?? '').split(',').filter(Boolean);
  if (!e.apiKey || !/^[\w-]+$/.test(id)) return Response.json({error: 'Unknown call.'}, {status: 400});
  const res = await fetch(`${XI}/conversations/${id}`, {headers: {'xi-api-key': e.apiKey}, cache: 'no-store'});
  if (!res.ok) return Response.json({status: 'ringing' satisfies CallStatus});
  const c = (await res.json()) as Conversation;
  const lines = c.transcript ?? [];
  // ElevenLabs goes initiated, in-progress, processing, done. The transcript is only complete at
  // "done", so "processing" (just after hang-up) still counts as talking; reading it then found no answer.
  const status: CallStatus =
    c.status === 'failed'
      ? 'failed'
      : c.status === 'done'
        ? 'done'
        : c.status === 'in-progress' || c.status === 'processing' || lines.length
          ? 'talking'
          : 'ringing';
  if (status !== 'done') return Response.json({status});
  const answered = lines.some(l => l.role === 'user' && l.message);
  const read = await decide(lines, ids);
  return Response.json({status, answered, ...read});
}
