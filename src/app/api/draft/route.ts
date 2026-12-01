import Anthropic from '@anthropic-ai/sdk';
import {zodOutputFormat} from '@anthropic-ai/sdk/helpers/zod';
import {z} from 'zod';
import {draftByRules, type BriefResult} from '@/lib/brief';
import groupsJson from '../../../../data/groups.json';
import orgJson from '../../../../data/org.json';

const Draft = z.object({
  targetKind: z.enum(['group', 'person', 'agent', 'unknown']),
  targetName: z.string(),
  type: z.enum(['per_user', 'shared']),
  limitUsd: z.number().nullable(),
  action: z.enum(['monitor', 'block']),
  hardCap: z.boolean(),
  alertPercents: z.array(z.number()),
  reasons: z.object({
    target: z.string(),
    type: z.string(),
    limit: z.string(),
    action: z.string(),
    alerts: z.string(),
  }),
});

const groupNames = (groupsJson as {name: string}[]).map(g => g.name).join(', ');
const agentNames = (orgJson as unknown as {sources: {name: string; type: string}[]}).sources.filter(s => s.type === 'agent').map(s => s.name).join(', ');

const SYSTEM = `You turn an admin's one-sentence brief into a draft monthly AI budget for PaceLLM, an AI gateway admin tool.

Facts:
- A budget is "per_user" (each person in scope gets their own monthly amount) or "shared" (one amount the whole group shares).
- A budget targets one group, or one named person (a person target is always per_user and is called an override).
- At the limit a budget either "monitor"s (requests continue and are logged) or "block"s (requests are rejected until the month resets). Block is the default unless the brief asks not to stop people.
- "hardCap" is true only when the brief says no other group budget may raise this limit.
- alertPercents are warning levels below 100, for example [80]. Use [80] when the brief names none.
- Groups in this organization: ${groupNames}. "Everyone" means the whole organization.
- A budget can also apply to one agent (its own usage only). Agents: ${agentNames}.

Rules:
- Use only what the brief says. Set limitUsd to null when no amount is given. Set targetKind to "unknown" and targetName to "" when no group or person is named.
- targetName must be a group or agent name from the lists, spelled exactly, or the person's full name as written (the app matches small spelling slips).
- Each reason is one short plain sentence (at most 14 words) saying which words of the brief led to that field, or that a default was used. No jargon.`;

// A small in-memory limit so a public link can't run up the bill.
const hits = new Map<string, number[]>();
function limited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter(t => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 10;
}

export async function POST(req: Request) {
  const {brief} = (await req.json()) as {brief?: string};
  const text = (brief ?? '').trim().slice(0, 600);
  if (!text) return Response.json({error: 'Describe the budget first.'}, {status: 400});

  const rules: BriefResult = {draft: draftByRules(text), source: 'rules'};
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'local';
  if (!process.env.ANTHROPIC_API_KEY || limited(ip)) return Response.json(rules);

  try {
    const client = new Anthropic();
    const response = await client.messages.parse({
      model: 'claude-opus-5-5',
      max_tokens: 4000,
      system: SYSTEM,
      messages: [{role: 'user', content: text}],
      output_config: {effort: 'low', format: zodOutputFormat(Draft)},
    });
    if (response.stop_reason === 'refusal' || !response.parsed_output) return Response.json(rules);
    const result: BriefResult = {draft: response.parsed_output, source: 'assistant'};
    return Response.json(result);
  } catch (error) {
    console.error('draft route', error instanceof Anthropic.APIError ? `${error.status} ${error.message}` : error);
    return Response.json(rules);
  }
}
