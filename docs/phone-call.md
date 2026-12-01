# Budget agent phone call

The budget agent can phone the admin and go through every request in Needs review by voice. Each answer is applied in Pace when the call ends, with an Undo note in Pace Assistant.

## How it is wired

- **Pace:** the "Set up call agent" button on Needs review opens `CallAgentDialog`. It posts to `/api/call` with the phone number and the waiting request ids. Pace Assistant can do the same with the `callForDecisions` tool.
- **Server:** `src/app/api/call/route.ts` builds the agent's script from the same data Needs review shows (`callPrompt` in `src/lib/phone-call.ts`) and asks ElevenLabs to place the call. While the call runs, the browser polls the route; when it ends, Claude reads the transcript and returns approve, decline or none per request.
- **ElevenLabs:** agent "Pace budget agent" places the call through an imported Twilio number.
- **Twilio:** owns a US number. Voice geo permissions allow Israel.

## Settings (Vercel, Production)

| Name | What it is |
| --- | --- |
| `ELEVENLABS_API_KEY` | ElevenLabs key with ElevenLabs Agents write access (secret) |
| `ELEVENLABS_AGENT_ID` | The agent's id |
| `ELEVENLABS_PHONE_NUMBER_ID` | The imported Twilio number's id in ElevenLabs |
| `CALL_KEY` | A made-up password. Calls only start from a browser that opened the site once with `?call=<CALL_KEY>` (secret) |
| `ANTHROPIC_API_KEY` | Already used by Pace Assistant; also reads the call transcript |

No phone number or key lives in this repo. A change to these settings needs a redeploy. Paste the key with ElevenLabs' "Copy to Clipboard": a key copied from the masked list arrives as dots and the call fails.

## Safety

- A call starts only when the admin presses "Call me now" (or asks Pace Assistant), never on its own.
- The server allows one call a minute, and the ElevenLabs agent has a daily call limit.
