import { type EngineClient, EngineError } from '@yuhd/engine/worker';
import { describe, expect, it, vi } from 'vitest';
import { engineHandle } from './engine-store.ts';

type Fake = EngineClient & { terminated: boolean };

function fakeClient(initError?: Error): Fake {
  const client = {
    terminated: false,
    init: vi.fn(async () => {
      if (initError) throw initError;
      return { status: 'ok' as const, value: { swiss: { version: '2.10.04', wasmSha256: 'x', ephemeris: [] } } };
    }),
    chart: vi.fn(),
    sensitivity: vi.fn(),
    timing: vi.fn(),
    positions: vi.fn(),
    terminate: vi.fn(() => {
      client.terminated = true;
    }),
  };
  return client as unknown as Fake;
}

describe('engineHandle', () => {
  it('starts and initializes one engine for concurrent jobs', async () => {
    const client = fakeClient();
    const factory = vi.fn(() => client);
    const handle = engineHandle(factory);
    const results = await Promise.all([handle.run(async () => 1), handle.run(async () => 2)]);
    expect(results).toEqual([1, 2]);
    expect(factory).toHaveBeenCalledTimes(1);
    expect(client.init).toHaveBeenCalledTimes(1);
  });

  it('after a load failure, stops the dead engine and starts a fresh one on the next job', async () => {
    const dead = fakeClient(new EngineError('wasm-load-failed', 'blocked by CSP'));
    const fresh = fakeClient();
    const factory = vi.fn().mockReturnValueOnce(dead).mockReturnValueOnce(fresh);
    const handle = engineHandle(factory);
    await expect(handle.run(async () => 'x')).rejects.toMatchObject({ code: 'wasm-load-failed' });
    expect(dead.terminated).toBe(true);
    await expect(handle.run(async () => 'ok')).resolves.toBe('ok');
    expect(factory).toHaveBeenCalledTimes(2);
  });

  it('keeps the engine when a job fails on its input', async () => {
    const client = fakeClient();
    const factory = vi.fn(() => client);
    const handle = engineHandle(factory);
    await expect(
      handle.run(async () => {
        throw new EngineError('invalid-input', 'lat out of range');
      }),
    ).rejects.toMatchObject({ code: 'invalid-input' });
    await handle.run(async () => 'again');
    expect(factory).toHaveBeenCalledTimes(1);
    expect(client.terminated).toBe(false);
  });

  it('a late failure from a stopped engine leaves the fresh engine running', async () => {
    const dead = fakeClient();
    const fresh = fakeClient();
    const factory = vi.fn<() => EngineClient>().mockReturnValueOnce(dead).mockReturnValueOnce(fresh);
    const handle = engineHandle(factory);
    let failLate: (error: Error) => void = () => {};
    let lateStarted = false;
    const first = handle.run(async () => {
      throw new EngineError('wasm-load-failed', 'the worker died');
    });
    const late = handle.run(
      () =>
        new Promise<never>((_resolve, reject) => {
          lateStarted = true;
          failLate = reject;
        }),
    );
    await expect(first).rejects.toMatchObject({ code: 'wasm-load-failed' });
    await vi.waitFor(() => expect(lateStarted).toBe(true));
    expect(dead.terminated).toBe(true);
    await expect(handle.run(async (engine) => engine)).resolves.toBe(fresh);

    failLate(new EngineError('wasm-load-failed', 'the worker died'));
    await expect(late).rejects.toMatchObject({ code: 'wasm-load-failed' });

    expect(fresh.terminated).toBe(false);
    await expect(handle.run(async (engine) => engine)).resolves.toBe(fresh);
    expect(factory).toHaveBeenCalledTimes(2);
  });

  it('tries again when the worker could not even be created', async () => {
    const client = fakeClient();
    const factory = vi
      .fn<() => EngineClient>()
      .mockImplementationOnce(() => {
        throw new DOMException('refused', 'SecurityError');
      })
      .mockReturnValueOnce(client);
    const handle = engineHandle(factory);
    await expect(handle.run(async () => 1)).rejects.toThrow('refused');
    await expect(handle.run(async () => 2)).resolves.toBe(2);
  });
});
