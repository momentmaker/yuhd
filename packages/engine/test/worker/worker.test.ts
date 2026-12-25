import { describe, expect, it, vi } from 'vitest';
import { EngineError } from '../../src/core/errors.ts';
import type { Runtime } from '../../src/core/types.ts';
import type { BirthInput } from '../../src/envelope/types.ts';
import * as publicEntry from '../../src/index.ts';
import * as workerEntry from '../../src/worker/client.ts';
import { createEngine, createEngineWorker, type EnginePort } from '../../src/worker/client.ts';
import { createRequestHandler, type Handler } from '../../src/worker/handler.ts';
import { runtimeSpecifiers } from '../helpers/imports.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const gandhi: BirthInput = {
  time: { known: true, utc: '1869-10-02T02:33:26Z' },
  lat: 21.6422,
  lon: 69.6093,
  sex: 'male',
};

function connect(handler: Handler) {
  const channel = new MessageChannel();
  channel.port1.addEventListener('message', (event) => {
    void handler(event.data).then((response) => channel.port1.postMessage(response));
  });
  channel.port1.start();
  return createEngine(channel.port2);
}

describe('engine client over a message port', () => {
  const engine = connect(createRequestHandler(sharedRuntime));

  it('initializes and reports the Swiss version', async () => {
    const outcome = await engine.init();
    expect(outcome.status === 'ok' && outcome.value.swiss.version).toBeTruthy();
  });

  it('returns a chart envelope', async () => {
    const outcome = await engine.chart(gandhi);
    expect(outcome.status === 'ok' && outcome.value.schema).toBe(1);
  });

  it('rejects bad input with invalid-input naming the field', async () => {
    await expect(engine.chart({ ...gandhi, lat: 91 })).rejects.toMatchObject({
      code: 'invalid-input',
      message: expect.stringContaining('lat'),
    });
  });

  it('rejects a request that cannot be cloned with invalid-input and stays usable', async () => {
    const withFunction = { ...gandhi, note: () => 'not cloneable' } as unknown as BirthInput;
    await expect(engine.chart(withFunction)).rejects.toMatchObject({ code: 'invalid-input' });
    const next = await engine.chart(gandhi);
    expect(next.status).toBe('ok');
  });

  it('drops a stale chart when a newer one was requested', async () => {
    const [first, second] = await Promise.all([engine.chart(gandhi), engine.chart({ ...gandhi, sex: 'female' })]);
    expect(first.status).toBe('stale');
    expect(second.status === 'ok' && second.value.input.sex).toBe('female');
  });

  it('returns the Earth under a birth sky, with the sign rising at a place', async () => {
    const outcome = await engine.earth(gandhi, [{ lat: 28.65, lon: 77.23 }]);
    expect(outcome.status === 'ok' && outcome.value.overhead).toHaveLength(7);
    expect(outcome.status === 'ok' && outcome.value.rising).toHaveLength(1);
  });

  it('returns positions for the living sky', async () => {
    const outcome = await engine.positions('2026-12-17T12:00:00Z', ['sun', 'moon'], { kind: 'tropical' });
    expect(outcome.status === 'ok' && outcome.value.map((p) => p.source)).toEqual(['swiss', 'swiss']);
  });
});

function silentWorker() {
  const target = new EventTarget();
  const state = { terminated: false };
  const port: EnginePort = {
    postMessage: () => {},
    addEventListener: (type: string, listener: (event: never) => void) =>
      target.addEventListener(type, listener as EventListener),
    terminate: () => {
      state.terminated = true;
    },
  };
  const emit = (type: string, fields: Record<string, unknown> = {}): void => {
    target.dispatchEvent(Object.assign(new Event(type), fields));
  };
  return { port, state, emit };
}

describe('engine client when the worker fails or is terminated', () => {
  it('rejects every pending request with wasm-load-failed when the worker reports an error', async () => {
    const worker = silentWorker();
    const engine = createEngine(worker.port);
    const pending = [engine.init(), engine.chart(gandhi)];
    worker.emit('error', { message: 'swisseph.wasm 404' });
    for (const request of pending) {
      await expect(request).rejects.toMatchObject({
        code: 'wasm-load-failed',
        message: expect.stringContaining('swisseph.wasm 404'),
      });
    }
  });

  it('rejects later requests at once after a worker error', async () => {
    const worker = silentWorker();
    const engine = createEngine(worker.port);
    worker.emit('error');
    await expect(engine.init()).rejects.toMatchObject({ code: 'wasm-load-failed' });
  });

  it('rejects every pending request with wasm-load-failed when a reply cannot be read', async () => {
    const worker = silentWorker();
    const engine = createEngine(worker.port);
    const pending = [engine.init(), engine.positions('2026-12-17T12:00:00Z', ['sun'], { kind: 'tropical' })];
    worker.emit('messageerror');
    for (const request of pending) await expect(request).rejects.toMatchObject({ code: 'wasm-load-failed' });
  });

  it('keeps answering after a reply that could not be read', async () => {
    const channel = new MessageChannel();
    const handler = createRequestHandler(sharedRuntime);
    channel.port1.addEventListener('message', (event) => {
      void handler(event.data).then((response) => channel.port1.postMessage(response));
    });
    channel.port1.start();
    const engine = createEngine(channel.port2);
    channel.port2.dispatchEvent(new Event('messageerror'));
    expect((await engine.init()).status).toBe('ok');
  });

  it('terminates the worker and settles pending requests as stale', async () => {
    const worker = silentWorker();
    const engine = createEngine(worker.port);
    const pending = engine.chart(gandhi);
    engine.terminate();
    expect([await pending, worker.state.terminated]).toEqual([{ status: 'stale' }, true]);
  });

  it('rejects requests made after terminate', async () => {
    const worker = silentWorker();
    const engine = createEngine(worker.port);
    engine.terminate();
    await expect(engine.init()).rejects.toMatchObject({
      code: 'internal',
      message: expect.stringContaining('terminated'),
    });
  });
});

describe('entry points', () => {
  it('export the EngineError class callers catch, from both the engine and ./worker', () => {
    expect([publicEntry.EngineError, workerEntry.EngineError]).toEqual([EngineError, EngineError]);
  });

  it('keep ./worker free of the engine: its modules load only the error class and each other', () => {
    const sources = import.meta.glob(['../../src/worker/client.ts', '../../src/worker/protocol.ts'], {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>;
    const loaded = Object.entries(sources).flatMap(([file, text]) =>
      runtimeSpecifiers(text).map((specifier) => `${file.split('/').pop()}: ${specifier}`),
    );
    expect(loaded.filter((entry) => !/: (\.\.\/core\/errors|\.\/protocol)\.ts$/.test(entry))).toEqual([]);
  });
});

describe('engine worker', () => {
  it('starts a module worker from the URL it is given', () => {
    const started: unknown[] = [];
    vi.stubGlobal(
      'Worker',
      class {
        constructor(url: string | URL, options: WorkerOptions) {
          started.push([String(url), options]);
        }
      },
    );
    try {
      createEngineWorker('https://example.test/engine/worker-abc123.js');
    } finally {
      vi.unstubAllGlobals();
    }
    expect(started).toEqual([['https://example.test/engine/worker-abc123.js', { type: 'module' }]]);
  });
});

describe('request handler', () => {
  it('rejects an unknown request type naming the field', async () => {
    const response = await createRequestHandler(sharedRuntime)({ id: 7, type: 'horoscope' });
    expect(response).toMatchObject({ id: 7, ok: false, error: { code: 'invalid-input', detail: { field: 'type' } } });
  });

  it('retries a failed load on the next request', async () => {
    let calls = 0;
    const load = async (): Promise<Runtime> => {
      calls += 1;
      if (calls === 1) throw new EngineError('wasm-load-failed', 'offline');
      return sharedRuntime();
    };
    const handle = createRequestHandler(load);
    expect(await handle({ id: 1, type: 'init' })).toMatchObject({ ok: false, error: { code: 'wasm-load-failed' } });
    expect((await handle({ id: 2, type: 'init' })).ok).toBe(true);
  });

  it('runs requests one at a time, in order', async () => {
    const events: string[] = [];
    const gate = (() => {
      let resolve: () => void = () => {};
      const promise = new Promise<void>((r) => {
        resolve = r;
      });
      return { promise, resolve };
    })();
    let calls = 0;
    const load = async (): Promise<Runtime> => {
      calls += 1;
      events.push(`load ${calls} start`);
      if (calls === 1) await gate.promise;
      events.push(`load ${calls} end`);
      return sharedRuntime();
    };
    const handle = createRequestHandler(load);
    const first = handle({ id: 1, type: 'init' }).then((r) => events.push(`answer ${r.id}`));
    const second = handle({ id: 2, type: 'horoscope' }).then((r) => events.push(`answer ${r.id}`));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(events).toEqual(['load 1 start']);
    gate.resolve();
    await Promise.all([first, second]);
    expect(events).toEqual(['load 1 start', 'load 1 end', 'answer 1', 'answer 2']);
  });

  it('keeps answering after a request throws', async () => {
    const handle = createRequestHandler(sharedRuntime);
    expect(await handle({ id: 1, type: 'horoscope' })).toMatchObject({ id: 1, ok: false });
    expect((await handle({ id: 2, type: 'init' })).ok).toBe(true);
  });

  it.each([
    ['null', null, 'request'],
    ['a string', 'init', 'request'],
    ['a missing id', { type: 'init' }, 'id'],
    ['a non-integer id', { id: 1.5, type: 'init' }, 'id'],
  ])('rejects %s naming the field', async (_title, request, field) => {
    const response = await createRequestHandler(sharedRuntime)(request);
    expect(response).toMatchObject({ ok: false, error: { code: 'invalid-input', detail: { field } } });
  });

  it.each([
    [
      'a bad bodies list',
      { bodies: ['sun', 'vulcan'], zodiac: { kind: 'tropical' }, utc: '2026-12-17T12:00:00Z' },
      'bodies',
    ],
    [
      'a bad zodiac',
      { bodies: ['sun'], zodiac: { kind: 'sidereal', ayanamsa: 'nope' }, utc: '2026-12-17T12:00:00Z' },
      'zodiac',
    ],
    ['a bad utc', { bodies: ['sun'], zodiac: { kind: 'tropical' }, utc: 'yesterday' }, 'utc'],
  ])('rejects positions with %s naming the field', async (_title, fields, field) => {
    const response = await createRequestHandler(sharedRuntime)({ id: 3, type: 'positions', ...fields });
    expect(response).toMatchObject({ id: 3, ok: false, error: { code: 'invalid-input', detail: { field } } });
  });
});

describe('the ./worker entry', () => {
  it('names no source worker, so a site bundler cannot emit a second worker', async () => {
    const source = await import('../../src/worker/client.ts?raw');
    expect(source.default).not.toContain("'./worker.ts'");
  });
});
