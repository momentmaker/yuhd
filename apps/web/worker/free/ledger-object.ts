import { DurableObject, type DurableObjectState } from 'cloudflare:workers';
import type { Env } from '../index.ts';
import { freeConfig, type Provider } from './config.ts';
import { Ledger } from './ledger.ts';

/**
 * The free readings' ledger in its Durable Object (spec §4): one instance, named "free-ledger", its SQLite storage,
 * and each call run to its end before the next, so no slot is given twice. Its methods are the ledger's, over RPC.
 */
export class FreeLedger extends DurableObject<Env> {
  readonly #ledger: Ledger;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const config = freeConfig(env);
    this.#ledger = new Ledger(ctx.storage.sql, {
      perDay: config.perDay,
      followUps: config.followUps,
      anthropicModel: config.anthropic.model,
      openaiModel: config.openai.model,
    });
  }

  status(nowMs: number) {
    return this.#ledger.status(nowMs);
  }
  hold(input: { email: string; ip: string; codeHash: string; nowMs: number; replaces?: string }) {
    return this.#ledger.hold(input);
  }
  releaseHold(input: { email: string; ip: string; nowMs: number }) {
    this.#ledger.releaseHold(input);
  }
  verify(input: { email: string; codeHash: string; readingId: string; nowMs: number }) {
    return this.#ledger.verify(input);
  }
  beginReading(readingId: string, nowMs: number, chartKey: string) {
    return this.#ledger.beginReading(readingId, nowMs, chartKey);
  }
  readingStarted(readingId: string) {
    this.#ledger.readingStarted(readingId);
  }
  readingFailed(readingId: string, nowMs: number) {
    this.#ledger.readingFailed(readingId, nowMs);
  }
  handBack(readingId: string) {
    this.#ledger.handBack(readingId);
  }
  beginFollowUp(readingId: string, nowMs: number, chartKey: string) {
    return this.#ledger.beginFollowUp(readingId, nowMs, chartKey);
  }
  followUpFailed(readingId: string) {
    this.#ledger.followUpFailed(readingId);
  }
  pause(provider: Provider, nowMs: number) {
    this.#ledger.pause(provider, nowMs);
  }
}
