import Anthropic from '@anthropic-ai/sdk';
import {tools} from '@/assistant/tools';
import {STATIC_INSTRUCTIONS, screenInstructions} from '@/assistant/prompt';

export const maxDuration = 60;

// Limits from the AI Chat Kit: one request from the admin can take several round trips
// (one per screen action), so the per-minute limit is roomy. The hard cap is the key's spend limit.
const hits = new Map<string, number[]>();
function limited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter(t => now - t < 600_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 150;
}

type Body = {messages: Anthropic.MessageParam[]; where?: string; controls?: string[]; voice?: boolean};

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) return Response.json({offline: true}, {status: 503});
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'local';
  if (limited(ip)) return Response.json({offline: true}, {status: 429});

  const raw = await req.text();
  if (raw.length > 400_000) return Response.json({error: 'The conversation is too long. Reload to start again.'}, {status: 413});
  const body = JSON.parse(raw) as Body;

  const client = new Anthropic();
  const encoder = new TextEncoder();
  const line = (data: unknown) => encoder.encode(JSON.stringify(data) + '\n');

  const stream = new ReadableStream({
    async start(controller) {
      try {
        const run = client.messages.stream(
          {
            model: 'claude-opus-5-5',
            max_tokens: 4000,
            // Stable instructions first and cached; the screen context changes every request, so it comes after.
            system: [
              {type: 'text', text: STATIC_INSTRUCTIONS, cache_control: {type: 'ephemeral'}},
              {type: 'text', text: screenInstructions(body.where ?? '', (body.controls ?? []).slice(0, 70), Boolean(body.voice))},
            ],
            tools,
            output_config: {effort: 'low'},
            messages: body.messages,
          },
          {signal: req.signal},
        );
        run.on('text', delta => controller.enqueue(line({type: 'text', delta})));
        const message = await run.finalMessage();
        controller.enqueue(line({type: 'done', content: message.content, stop_reason: message.stop_reason}));
      } catch (error) {
        if (!req.signal.aborted) {
          const detail = error instanceof Anthropic.APIError ? `${error.status} ${error.message}` : String(error);
          console.error('chat route', detail);
          controller.enqueue(line({type: 'error', message: 'Pace Assistant could not answer just now.'}));
        }
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {headers: {'content-type': 'application/x-ndjson', 'cache-control': 'no-store'}});
}
