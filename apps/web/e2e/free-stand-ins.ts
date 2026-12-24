import { createServer } from 'node:http';

/**
 * Local stand-ins for what the Worker reaches when free readings are on (free-reading spec §9): Anthropic streaming a
 * short reading, or a short answer to a follow-up; Resend, keeping each email so a test can read its code; and
 * Turnstile's siteverify, passing every check. No real money or email leaves the machine. Run with Node.
 */
export const STAND_IN_PORT = 4431;

const READING = '# The Deer\n\n## The core\n\nYou begin things ⟦hd:type:manifestor⟧. ';
const ANSWER = 'Saturn waits.';

const event = (name: string, data: unknown): string => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
const stream = (text: string): string =>
  [
    event('message_start', { type: 'message_start', message: { id: 'msg_e2e' } }),
    event('content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } }),
    event('message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn' } }),
    event('message_stop', { type: 'message_stop' }),
  ].join('');

/** The last email sent to each address, as Resend was asked to send it. */
const sent = new Map<string, string>();

if (process.argv[1]?.endsWith('free-stand-ins.ts')) {
  createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    const url = new URL(request.url ?? '/', `http://127.0.0.1:${STAND_IN_PORT}`);
    if (url.pathname === '/turnstile/v0/siteverify') {
      response.writeHead(200, { 'content-type': 'application/json' }).end('{"success":true}');
    } else if (url.pathname === '/emails') {
      const email = JSON.parse(body) as { to: string[]; text: string };
      for (const to of email.to) sent.set(to, email.text);
      response.writeHead(200, { 'content-type': 'application/json' }).end('{"id":"email-e2e"}');
    } else if (url.pathname === '/sent') {
      response.writeHead(200, { 'content-type': 'text/plain' }).end(sent.get(url.searchParams.get('to') ?? '') ?? '');
    } else if (url.pathname === '/anthropic/messages') {
      const asked = JSON.parse(body) as { messages: unknown[] };
      response
        .writeHead(200, { 'content-type': 'text/event-stream' })
        .end(stream(asked.messages.length > 1 ? ANSWER : READING));
    } else if (url.pathname === '/') {
      response.writeHead(200).end('stand-ins');
    } else {
      response.writeHead(404).end();
    }
  }).listen(STAND_IN_PORT, '127.0.0.1');
}
