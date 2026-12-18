import { engineFailureMessage } from '../lib/engine/engine-messages';
import { engineHandle } from '../lib/engine/engine-store';

const status = document.querySelector<HTMLElement>('[data-engine-status]');
const retry = document.querySelector<HTMLButtonElement>('[data-engine-retry]');
const handle = engineHandle();

function showFailure(message: string): void {
  if (!status || !retry) return;
  status.textContent = message;
  status.dataset['state'] = 'failed';
  retry.hidden = false;
}

async function check(): Promise<void> {
  if (!status || !retry) return;
  retry.hidden = true;
  status.textContent = 'Starting the engine…';
  try {
    const t0 = performance.now();
    const outcome = await handle.run((engine) =>
      engine.chart({ time: { known: true, utc: '2000-01-01T12:00:00Z' }, lat: 51.4779, lon: 0, sex: null }),
    );
    const ms = Math.round(performance.now() - t0);
    if (outcome.status !== 'ok') {
      showFailure('The engine answered, but not with a chart. Try again.');
      return;
    }
    const { version, commit, swiss } = outcome.value.engine;
    status.textContent = `Engine ready: version ${version} (${commit.slice(0, 7)}), Swiss Ephemeris ${swiss.version}, ${swiss.ephemeris.length} ephemeris files verified. First chart in ${ms} ms.`;
    status.dataset['state'] = 'ready';
  } catch (error) {
    showFailure(engineFailureMessage(error));
  }
}

retry?.addEventListener('click', () => {
  void check();
});
void check();
