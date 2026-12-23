import { describe, expect, it } from 'vitest';
import { type SseEvent, sseEvents } from './sse.ts';

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

function streamOf(...chunks: Uint8Array[]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
}

async function eventsOf(stream: ReadableStream<Uint8Array>): Promise<SseEvent[]> {
  const events: SseEvent[] = [];
  for await (const event of sseEvents(stream)) events.push(event);
  return events;
}

describe('sseEvents', () => {
  it('reads each event with its type and its data', async () => {
    const stream = streamOf(bytes('event: message_start\ndata: {"a":1}\n\nevent: message_stop\ndata: {}\n\n'));
    expect(await eventsOf(stream)).toEqual([
      { event: 'message_start', data: '{"a":1}' },
      { event: 'message_stop', data: '{}' },
    ]);
  });

  it('calls an event with no type a message, as chat completions send theirs', async () => {
    expect(await eventsOf(streamOf(bytes('data: {"x":1}\n\ndata: [DONE]\n\n')))).toEqual([
      { event: 'message', data: '{"x":1}' },
      { event: 'message', data: '[DONE]' },
    ]);
  });

  it("joins an event's data lines with newlines", async () => {
    expect(await eventsOf(streamOf(bytes('data: one\ndata: two\n\n')))).toEqual([
      { event: 'message', data: 'one\ntwo' },
    ]);
  });

  it('reads the same events wherever the network splits the bytes, inside a character included', async () => {
    // #given an event whose text holds ⟦ and ⟧, three bytes each in UTF-8
    const text = 'event: delta\ndata: {"text":"Moon ⟦jy:moon:sign:cancer⟧"}\n\n';
    const whole = bytes(text);
    const expected = [{ event: 'delta', data: '{"text":"Moon ⟦jy:moon:sign:cancer⟧"}' }];
    // #when it arrives in two pieces, cut at every byte
    const cuts = await Promise.all(
      Array.from({ length: whole.length - 1 }, (_, at) =>
        eventsOf(streamOf(whole.slice(0, at + 1), whole.slice(at + 1))),
      ),
    );
    // #then every cut reads as the whole
    expect(cuts.every((events) => JSON.stringify(events) === JSON.stringify(expected))).toBe(true);
  });

  it('takes CRLF and CR line ends as LF, a CR split from its LF included', async () => {
    const crlf = streamOf(bytes('data: a\r'), bytes('\n\r\ndata: b\r\rdata: c\n\n'));
    expect(await eventsOf(crlf)).toEqual([
      { event: 'message', data: 'a' },
      { event: 'message', data: 'b' },
      { event: 'message', data: 'c' },
    ]);
  });

  it('skips comments and the id and retry fields, and takes a field with no space after its colon', async () => {
    // #given OpenRouter's keep-alive comment between events
    const stream = streamOf(bytes(': OPENROUTER PROCESSING\n\nid: 7\nretry: 100\nevent:delta\ndata:{"t":1}\n\n'));
    expect(await eventsOf(stream)).toEqual([{ event: 'delta', data: '{"t":1}' }]);
  });

  it('gives no event for a block with no data line', async () => {
    expect(await eventsOf(streamOf(bytes('event: ping\n\ndata: x\n\n')))).toEqual([{ event: 'message', data: 'x' }]);
  });

  it('still gives the last event when the stream ends without its blank line', async () => {
    expect(await eventsOf(streamOf(bytes('data: last words')))).toEqual([{ event: 'message', data: 'last words' }]);
  });

  it('cancels the stream when its reader stops early, so the connection is let go', async () => {
    // #given a stream that would go on
    let cancelled = false;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.enqueue(bytes('data: more\n\n'));
      },
      cancel() {
        cancelled = true;
      },
    });
    // #when its reader takes one event and stops
    for await (const _event of sseEvents(stream)) break;
    // #then the stream was cancelled
    expect(cancelled).toBe(true);
  });
});
