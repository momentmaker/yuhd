/** One server-sent event: its type ("message" when the stream names none) and its data, lines joined by newlines. */
export type SseEvent = { event: string; data: string };

const LINE_END = /\r\n|\r|\n/;

/** Reads a stream's lines into events, as the HTML standard's event stream format says. */
class EventReader {
  #type = '';
  #data: string[] | null = null;

  /** Takes one line; gives the event a blank line ends, if it has data. */
  line(line: string): SseEvent | null {
    if (line === '') {
      const event = this.#data === null ? null : { event: this.#type || 'message', data: this.#data.join('\n') };
      this.#type = '';
      this.#data = null;
      return event;
    }
    if (line.startsWith(':')) return null;
    const colon = line.indexOf(':');
    const field = colon === -1 ? line : line.slice(0, colon);
    const value = colon === -1 ? '' : line.slice(colon + 1).replace(/^ /, '');
    if (field === 'event') this.#type = value;
    else if (field === 'data') this.#data = [...(this.#data ?? []), value];
    return null;
  }
}

/** The text's whole lines, and what is left: a CR at the very end may be half of a CRLF still on its way. */
function wholeLines(text: string): { lines: string[]; rest: string } {
  const lines: string[] = [];
  const ends = new RegExp(LINE_END, 'g');
  let start = 0;
  for (let end = ends.exec(text); end; end = ends.exec(text)) {
    if (end[0] === '\r' && end.index === text.length - 1) break;
    lines.push(text.slice(start, end.index));
    start = end.index + end[0].length;
  }
  return { lines, rest: text.slice(start) };
}

/**
 * The events of a server-sent-events stream, the one parser both adapters read through (spec §7). Comments (OpenRouter
 * sends ": OPENROUTER PROCESSING" while it waits) and the id and retry fields are skipped. An event the stream ends
 * without its blank line is still given, so a reading's last words are never dropped. Stopping early cancels the
 * stream, which lets its connection go.
 */
export async function* sseEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<SseEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const events = new EventReader();
  let rest = '';
  let reading = true;
  try {
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      const read = wholeLines(rest + decoder.decode(chunk.value, { stream: true }));
      rest = read.rest;
      for (const line of read.lines) {
        const event = events.line(line);
        if (event) yield event;
      }
    }
    reading = false;
    for (const line of [...(rest + decoder.decode()).split(LINE_END), '']) {
      const event = events.line(line);
      if (event) yield event;
    }
  } catch (error) {
    reading = false;
    throw error;
  } finally {
    if (reading) await reader.cancel();
  }
}
