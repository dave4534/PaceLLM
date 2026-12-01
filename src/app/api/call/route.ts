import Anthropic from '@anthropic-ai/sdk';
import {zodOutputFormat} from '@anthropic-ai/sdk/helpers/zod';
import {z} from 'zod';
import {callPrompt, decisionByRules, requestById, type CallDecision, type CallStatus} from '@/lib/phone-call';

// The budget agent's phone call. ElevenLabs runs the voice conversation over a Twilio number; Pace
// only starts the call and reads how it went. Keys and the number to ring live in Vercel's
// environment variables, never in the repo:
//   ELEVENLABS_API_KEY, ELEVENLABS_AGENT_ID, ELEVENLABS_PHONE_NUMBER_ID  the call service
//   CALL_TO                                                              the number to ring, like +972501234567
//   CALL_KEY                                                             a password; calls only start when the page sends it
const XI = process.env.ELEVENLABS_API_BASE ?? 'https://api.elevenlabs.io/v1/convai';
const env = () => ({
  apiKey: process.env.ELEVENLABS_API_KEY,
  agentId: process.env.ELEVENLABS_AGENT_ID,
  numberId: process.env.ELEVENLABS_PHONE_NUMBER_ID,
  to: process.env.CALL_TO,
  key: process.env.CALL_KEY,
});

// One call a minute at most, so a double press can't ring twice.
let lastCall = 0;

/** Start a call about one waiting request. */
export async function POST(req: Request) {
  const {requestId, key} = (await req.json()) as {requestId?: string; key?: string};
  const e = env();
  if (!e.apiKey || !e.agentId || !e.numberId || !e.to || !e.key) {
    return Response.json({error: 'Phone calls are not set up yet.'}, {status: 503});
  }
  if (key !== e.key) return Response.json({error: 'Phone calls are off on this link.'}, {status: 403});
  const r = requestById(requestId ?? '');
  if (!r) return Response.json({error: 'That request is no longer waiting.'}, {status: 404});
  if (Date.now() - lastCall < 60_000) return Response.json({error: 'A call started less than a minute ago.'}, {status: 429});
  lastCall = Date.now();

  const res = await fetch(`${XI}/twilio/outbound-call`, {
    method: 'POST',
    headers: {'xi-api-key': e.apiKey, 'content-type': 'application/json'},
    body: JSON.stringify({
      agent_id: e.agentId,
      agent_phone_number_id: e.numberId,
      to_number: e.to,
      conversation_initiation_client_data: {
        // The greeting is set on the agent itself (ElevenLabs allows overriding the prompt, not it).
        conversation_config_override: {agent: {prompt: {prompt: callPrompt(r)}}},
      },
    }),
  });
  const body = (await res.json().catch(() => ({}))) as {success?: boolean; conversation_id?: string; message?: string; detail?: unknown};
  if (!res.ok || !body.success || !body.conversation_id) {
    console.error('call start', res.status, JSON.stringify(body).slice(0, 400));
    lastCall = 0;
    return Response.json({error: "The call didn't start. Check the call service settings."}, {status: 502});
  }
  return Response.json({conversationId: body.conversation_id});
}

type Conversation = {status?: string; transcript?: {role: string; message?: string | null}[]};

const Verdict = z.object({decision: z.enum(['approve', 'decline', 'none'])});

async function decide(lines: {role: string; message?: string | null}[]): Promise<CallDecision> {
  const userTurns = lines.filter(l => l.role === 'user' && l.message).map(l => l.message as string);
  if (!userTurns.length) return 'none';
  if (!process.env.ANTHROPIC_API_KEY) return decisionByRules(userTurns);
  try {
    const client = new Anthropic();
    const transcript = lines.filter(l => l.message).map(l => `${l.role === 'agent' ? 'Agent' : 'Admin'}: ${l.message}`).join('\n');
    const response = await client.messages.parse({
      model: 'claude-opus-5-5',
      max_tokens: 1000,
      system:
        'You read the transcript of a phone call where a budget agent asks an admin to approve or decline one request. Return "approve" or "decline" only when the admin clearly gave that final answer (the last clear answer wins). Otherwise return "none".',
      messages: [{role: 'user', content: transcript}],
      output_config: {effort: 'low', format: zodOutputFormat(Verdict)},
    });
    return response.parsed_output?.decision ?? decisionByRules(userTurns);
  } catch (error) {
    console.error('call decide', error instanceof Anthropic.APIError ? `${error.status} ${error.message}` : error);
    return decisionByRules(userTurns);
  }
}

/** How the call is going, and once it ends, what the admin decided. */
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const e = env();
  // The setup dialog asks whether calls are connected and which number rings, shown masked.
  if (params.has('info')) {
    const ready = Boolean(e.apiKey && e.agentId && e.numberId && e.to && e.key);
    const to = (e.to ?? '').replace(/\s/g, '');
    return Response.json({ready, number: to.length > 4 ? `${to.slice(0, 4)} ••• ${to.slice(-4)}` : null});
  }
  const id = params.get('id') ?? '';
  if (!e.apiKey || !/^[\w-]+$/.test(id)) return Response.json({error: 'Unknown call.'}, {status: 400});
  const res = await fetch(`${XI}/conversations/${id}`, {headers: {'xi-api-key': e.apiKey}, cache: 'no-store'});
  if (!res.ok) return Response.json({status: 'ringing' satisfies CallStatus});
  const c = (await res.json()) as Conversation;
  const lines = c.transcript ?? [];
  const status: CallStatus =
    c.status === 'failed' ? 'failed' : c.status === 'done' || c.status === 'processing' ? 'done' : lines.length ? 'talking' : 'ringing';
  if (status !== 'done') return Response.json({status});
  const answered = lines.some(l => l.role === 'user' && l.message);
  return Response.json({status, answered, decision: await decide(lines)});
}
