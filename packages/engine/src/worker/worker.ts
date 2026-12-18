import { loadRuntime } from '../core/runtime.ts';
import { createRequestHandler } from './handler.ts';
import type { Response } from './protocol.ts';

type WorkerScope = {
  addEventListener(type: 'message', listener: (event: MessageEvent<unknown>) => void): void;
  postMessage(message: Response): void;
};

const scope = globalThis as unknown as WorkerScope;
const handle = createRequestHandler(() => loadRuntime());
scope.addEventListener('message', (event) => {
  void handle(event.data).then((response) => scope.postMessage(response));
});
