<script lang="ts">
import type { TimingReport } from '@yuhd/engine';
import { ENGINE_VERSION } from '@yuhd/engine/version';
import { onMount, tick } from 'svelte';
import { resolveBirth } from '../../lib/birth/resolve';
import { skyAyanamsa } from '../../lib/chart/ayanamsa';
import { birthSky, type EclipticPositions } from '../../lib/chart/birth-sky';
import { chartTarget, profileFromPayload } from '../../lib/chart/chart-link';
import {
  type ChartProfile,
  changeConventions,
  openChart,
  skyPositions,
  timingNow,
} from '../../lib/chart/chart-session';
import { type ConventionSystem, conventionsLine, conventionsSummary, withChoice } from '../../lib/chart/conventions';
import { FOLDS } from '../../lib/chart/fact-folds';
import { chartFacts, type FactGroup } from '../../lib/chart/facts';
import { birthLine, recomputedLine, skyLabel, warningLines } from '../../lib/chart/header-text';
import { bodyLinks, bodyOfId, type SkyBody } from '../../lib/chart/links';
import { startMeanings } from '../../lib/chart/meanings';
import { nowStrip } from '../../lib/chart/now';
import { type ChartStyle, VARGAS, type Varga } from '../../lib/chart/rasi-geometry';
import { chartMetas, readingsFor, readingsTitle } from '../../lib/chart/readings';
import { clampPan, guardRise, PHONE_QUERY, type Point, skyLayout } from '../../lib/chart/sky-view';
import { type Area, nodesMeeting, sameAreas, textHoles, wordArea } from '../../lib/chart/text-holes';
import { engineFailureMessage } from '../../lib/engine/engine-messages';
import { type EngineHandle, engineHandle } from '../../lib/engine/engine-store';
import type { ReadingRecord } from '../../lib/reading/record';
import { onProfilesChange } from '../../lib/storage/device';
import {
  chartFits,
  displayName,
  memoryProfileStore,
  needsRecompute,
  openProfileStore,
  type Profile,
  type ProfileStore,
  sameInput,
} from '../../lib/storage/profiles';
import { exportFileName, exportProfiles, saveFile } from '../../lib/storage/yuhd-file';
import BaziFigure from './BaziFigure.svelte';
import BirthSky from './BirthSky.svelte';
import Bodygraph from './Bodygraph.svelte';
import BodyRow from './BodyRow.svelte';
import ChartNav from './ChartNav.svelte';
import ChartWho from './ChartWho.svelte';
import ConventionsPanel from './ConventionsPanel.svelte';
import EngineFailure from './EngineFailure.svelte';
import FactsList from './FactsList.svelte';
import Gather from './Gather.svelte';
import HanText from './HanText.svelte';
import NowStrip from './NowStrip.svelte';
import RasiChart from './RasiChart.svelte';
import Readings from './Readings.svelte';
import SkyBand from './SkyBand.svelte';
import ThreadsLayer from './ThreadsLayer.svelte';

type Props = {
  openStore?: () => Promise<ProfileStore>;
  engine?: EngineHandle;
  engineVersion?: string;
  now?: () => Date;
  still?: boolean;
  hash?: () => string;
  afterLoad?: () => Promise<void>;
  /** Starts loading the chart meanings once the page has drawn (3c spec §5); tests pass a stand-in. */
  meanings?: () => void;
  download?: (name: string, text: string) => void;
  navigate?: (url: string) => void;
};

/** The engine's downloads start after the page has loaded, so they never compete with its first paint. */
function whenLoaded(): Promise<void> {
  if (document.readyState === 'complete') return Promise.resolve();
  return new Promise((resolve) => addEventListener('load', () => resolve(), { once: true }));
}

const CHART_REFUSED = "This browser didn't let the page keep the chart, so it is worked out again next time.";

/** Each chart's entrance, from the first grain to the finished figure: shorter than the home page's birth mark. */
const CHART_GATHER_MS = 1500;

function prefersStill(): boolean {
  return new URLSearchParams(location.search).has('still') || matchMedia('(prefers-reduced-motion: reduce)').matches;
}

let {
  openStore = openProfileStore,
  engine = engineHandle(),
  engineVersion = ENGINE_VERSION,
  now = () => new Date(),
  still = prefersStill(),
  hash = () => location.hash,
  afterLoad = whenLoaded,
  meanings = startMeanings,
  download = saveFile,
  navigate = (url: string) => location.assign(url),
}: Props = $props();

type Status = 'loading' | 'unreadable' | 'missing' | 'damaged' | 'computing' | 'ready' | 'failed';

const uid = $props.id();
let store = $state.raw<ProfileStore | null>(null);
/**
 * Where the open chart is held: the device's store, or this visit's memory for a chart a link carried onto a device
 * that keeps profiles.
 */
let chartStore = $state.raw<ProfileStore | null>(null);
/** Charts a link carried onto a device that keeps profiles: held for this visit, never added to its profiles. */
const visiting = memoryProfileStore();
let profiles = $state.raw<Profile[]>([]);
let profile = $state.raw<Profile | null>(null);
let status = $state<Status>('loading');
let failure = $state('');
let recomputed = $state<string | null>(null);
let notice = $state('');
/** What became of the last convention change, when it was not simply made; the conventions panel says it. */
let conventionNote = $state('');
let timing = $state.raw<TimingReport | null>(null);
let positions = $state.raw<EclipticPositions | null>(null);
let nowState = $state<'working' | 'ready' | 'failed'>('working');
let nowFailure = $state('');
let selected = $state<SkyBody>('sun');
/** The placement a reading's note links to (spec §3.5), and the one last brought into view. */
let litId = $state<string | null>(null);
let litShown: string | null = null;
let releaseLit = (): void => {};
let varga = $state<Varga>('d1');
let style = $state<ChartStyle>('south');
let busy = $state(false);
let conventionsOpen = $state(false);
let pan = $state(0);
// The sky is drawn as wide as the hero, in CSS pixels; the fixed band spans the page without its scrollbar.
// Whether it is a phone's sky is the stylesheet's call, which counts the scrollbar.
let view = $state.raw({
  width: document.documentElement.clientWidth,
  height: innerHeight,
  phone: matchMedia(PHONE_QUERY).matches,
});
let pageWidth = $state(document.documentElement.clientWidth);
let hidden = $state(false);
let marker = $state.raw<Point | null>(null);
let bandDot = $state.raw<Point | null>(null);
let bandShown = $state(false);
let hero = $state<HTMLElement | null>(null);
let main = $state<HTMLElement | null>(null);
let who = $state<HTMLElement | null>(null);
let smallViewport = $state<HTMLElement | null>(null);
/** How far down the sky the hero's words reach, from its top. */
let over = $state(0);
/** Each of the hero's words' own boxes, from the sky's top left, which the guard keeps the arc from running along. */
let words = $state.raw<Area[]>([]);
let threadsDue = $state(0);
let panPending = 0;
let panFrame = 0;
let nowRun = 0;
/** Each open, and each time the open chart is worked out again, supersedes the ones before it. */
let chartRun = 0;
let forgotten = false;
let storeReady: Promise<ProfileStore> | null = null;
/**
 * The profiles a can't-keep window's links carried, by the birth they carry, so going back to a link, or following the
 * switcher's own link to a chart, does not add it twice.
 */
const carried = new Map<string, Profile>();

/** A carried chart, known by its name, when it was made, and the birth: not by the link's date or its conventions. */
function carriedKey(profile: Profile): string {
  return JSON.stringify([profile.label, profile.createdAt, profile.details, profile.sex]);
}

const deviceKeeps = $derived(store?.persistent ?? true);
/** Whether the open chart is kept on this device. */
const keeps = $derived(chartStore ? chartStore.persistent : deviceKeeps);
const envelope = $derived(status === 'ready' ? (profile?.envelope ?? null) : null);
const groups = $derived(envelope ? chartFacts(envelope) : []);
const facts = $derived(new Map(groups.flatMap((group) => group.facts.map((fact) => [fact.key, fact] as const))));
const groupOf = (system: FactGroup['system']): FactGroup | null => groups.find((g) => g.system === system) ?? null;
const humanDesignFacts = $derived(groupOf('human-design'));
const jyotishFacts = $derived(groupOf(varga === 'd1' ? 'jyotish' : varga === 'd9' ? 'jyotish-d9' : 'jyotish-d10'));
const baziFacts = $derived(groupOf('bazi'));
const links = $derived(envelope ? bodyLinks(envelope) : []);
const link = $derived(links.find((l) => l.body === selected) ?? null);
const lit = $derived(
  new Set(link ? [...link.factKeys.humanDesign, ...link.factKeys.jyotish, ...link.factKeys.bazi] : []),
);
const cited = $derived(
  new Set(litId ? [...facts.values()].filter((fact) => fact.ids.includes(litId ?? '')).map((fact) => fact.key) : []),
);
const sky = $derived(profile ? birthSky(profile.input, status === 'failed' ? null : positions) : null);
// The path alone, known from the birth moment, so the sky does not move again when the bodies arrive.
const peak = $derived(sky ? sky.ecliptic.reduce((high, point) => Math.max(high, point.alt), 0) : 0);
const ayanamsa = $derived(profile && sky ? skyAyanamsa(profile.conventions, profile.envelope, sky.at) : 0);
// The guard, worked out when the view, the path or the hero's words change: never per selection, frame or scroll.
// The failed sky keeps the comp's steep arc: it has no bodies to keep off the words.
const rise = $derived.by((): number => {
  if (!sky || !profile) return 0;
  const tall = skyLayout(view, {
    lat: profile.input.lat,
    selected: null,
    failed: status === 'failed',
    window: !profile.input.time.known,
    pan,
  });
  return status === 'failed' ? tall.scale : guardRise(tall, sky.ecliptic, words);
});
const layout = $derived(
  sky && profile
    ? skyLayout(view, {
        lat: profile.input.lat,
        // Earth is marked under the visitor's feet, so a phone does not turn to the point opposite the Sun.
        selected: selected === 'earth' ? null : (sky.placements[selected] ?? null),
        failed: status === 'failed',
        window: !profile.input.time.known,
        pan,
        over,
        words,
        peak,
        rise,
      })
    : null,
);
const resolved = $derived(profile ? resolveBirth(profile.details, now().getTime()) : null);
const line = $derived(profile && resolved?.status === 'ok' ? birthLine(profile.details, resolved) : '');
const strip = $derived(timing && envelope ? nowStrip(timing, envelope) : null);
const metas = $derived(envelope ? chartMetas(envelope, facts) : null);

/** A reading's note asked for a placement: select its body, show its chart's varga, and light its rows. */
function light(id: string | null): void {
  releaseLit();
  litId = id;
  litShown = null;
  if (!id) return;
  selected = bodyOfId(id) ?? 'sun';
  varga = id.includes(':d9:') ? 'd9' : id.includes(':d10:') ? 'd10' : 'd1';
}

function select(body: SkyBody): void {
  selected = body;
}

/** A drag sends a move per pointer event; the sky is drawn again once per frame, with all of them. */
function panBy(dx: number): void {
  panPending += dx;
  if (panFrame) return;
  panFrame = requestAnimationFrame(() => {
    panFrame = 0;
    const moved = panPending;
    panPending = 0;
    if (layout) pan = clampPan(pan - moved / layout.scale);
  });
}

function measureView(): void {
  pageWidth = document.documentElement.clientWidth;
  const width = hero?.clientWidth ?? pageWidth;
  // 100svh: a toolbar shown and hidden on scroll does not change it, so scrolling never moves the sky.
  const height = smallViewport?.clientHeight ?? innerHeight;
  const phone = matchMedia(PHONE_QUERY).matches;
  if (width === view.width && height === view.height && phone === view.phone) return;
  view = { width, height, phone };
  measureWords();
}

/** The hero's words, measured as they change size, as the view changes and once the fonts are ready. */
function measureWords(): void {
  if (!who || !hero) return;
  const box = hero.getBoundingClientRect();
  over = Math.ceil(who.getBoundingClientRect().bottom - box.top);
  const measured = textHoles(nodesMeeting(who.querySelectorAll('[data-sky-text]'), box), box).map(wordArea);
  if (!sameAreas(measured, words)) words = measured;
}

type Found = { profile: Profile | 'damaged' | null; holder: ProfileStore };

/**
 * The profile the fragment names, or 'damaged' when it carries birth details that can't be read, and the store that
 * holds it. A carried link opens the same way everywhere: in a window that can't keep anything its chart joins that
 * window's profiles, and on a device that keeps profiles it is held for this visit only.
 */
async function findProfile(source: ProfileStore): Promise<Found> {
  const target = chartTarget(hash());
  if (target.kind === 'damaged') return { profile: 'damaged', holder: source };
  if (target.kind === 'profile') return { profile: (await source.get(target.id)) ?? null, holder: source };
  if (target.kind === 'payload') {
    const holder = source.persistent ? visiting : source;
    const made = profileFromPayload(target.text, now());
    if (!made) return { profile: 'damaged', holder };
    const known = carried.get(carriedKey(made));
    if (!known) {
      await holder.put(made);
      carried.set(carriedKey(made), made);
    }
    const held = known ?? made;
    return { profile: (await holder.get(held.id)) ?? held, holder };
  }
  const active = await source.setting('activeProfile');
  return { profile: active ? ((await source.get(active)) ?? null) : null, holder: source };
}

/**
 * Once another tab forgets everything, the page finds nothing on the device and keeps nothing there, so a chart
 * still being worked out, or a setting changed on the way home, never writes the forgotten profile back.
 */
function forgettable(source: ProfileStore): ProfileStore {
  const skipped = async (): Promise<void> => {};
  return {
    persistent: source.persistent,
    list: async () => (forgotten ? [] : source.list()),
    get: async (id) => (forgotten ? undefined : source.get(id)),
    put: (next) => (forgotten ? skipped() : source.put(next)),
    putMany: (list, readings) => (forgotten ? skipped() : source.putMany(list, readings)),
    remove: (id) => (forgotten ? skipped() : source.remove(id)),
    readings: async (id) => (forgotten ? [] : source.readings(id)),
    putReading: (reading) => (forgotten ? skipped() : source.putReading(reading)),
    removeReading: (id) => (forgotten ? skipped() : source.removeReading(id)),
    setReadingIds: async (id, ids) => (forgotten ? false : source.setReadingIds(id, ids)),
    setting: async (key) => (forgotten ? undefined : source.setting(key)),
    setSetting: (key, value) => (forgotten ? skipped() : source.setSetting(key, value)),
  };
}

/** One store for the page's life: an open that starts while the first is still connecting waits for that connection. */
function connect(): Promise<ProfileStore> {
  storeReady ??= openStore().then(
    (opened) => {
      const wrapped = forgettable(opened);
      store = wrapped;
      return wrapped;
    },
    (error: unknown) => {
      storeReady = null;
      throw error;
    },
  );
  return storeReady;
}

/**
 * A write the session skipped because another tab deleted the profile, or changed its birth details or conventions
 * meanwhile, is not the browser refusing it: only a profile the chart still fits, once `written` onto it, was refused.
 */
async function browserRefused(
  source: ProfileStore,
  id: string,
  written: (stored: Profile) => Profile,
): Promise<boolean> {
  try {
    const stored = await source.get(id);
    return stored !== undefined && chartFits(written(stored));
  } catch (error) {
    console.warn('yuhd: the open profile could not be read back after a write', error);
    // Forget everything in another tab deletes the database and closes this tab's connection: nothing is kept.
    return !(error instanceof DOMException && error.name === 'InvalidStateError');
  }
}

async function remember(source: ProfileStore, found: Profile, kept: boolean): Promise<void> {
  try {
    style = (await source.setting('jyotishStyle')) ?? 'south';
    // A chart held only for this visit is not one of the device's profiles, so the home page never looks for it.
    if (kept) await source.setSetting('activeProfile', found.id);
  } catch (error) {
    console.warn('yuhd: the open profile and the chart style could not be remembered', error);
    notice = "This browser didn't let the page remember which chart you opened.";
  }
}

/** Forgets what the page knew about now and the sky's bodies, and any answer still on its way, for another birth. */
function clearNow(): void {
  nowRun += 1;
  timing = null;
  positions = null;
}

/** The chart's name, or why there is none, takes focus, so a screen reader reads where the visitor has arrived. */
async function focusHeading(onlyIfLost = false): Promise<void> {
  await tick();
  // Another tab's change is not the visitor's: focus that is still somewhere on the page stays there.
  if (onlyIfLost && document.activeElement !== document.body) return;
  document.querySelector<HTMLElement>('.chart-page main h1')?.focus();
}

/** Opens what the fragment names; `moved` when the visitor followed a link to it, so the heading takes focus. */
async function open({ first = false, moved = false }: { first?: boolean; moved?: boolean } = {}): Promise<void> {
  const run = ++chartRun;
  status = 'loading';
  failure = '';
  recomputed = null;
  notice = '';
  conventionNote = '';
  chartStore = null;
  clearNow();
  let source: ProfileStore;
  let listed: Profile[];
  let found: Profile | 'damaged' | null;
  let holder: ProfileStore;
  try {
    source = await connect();
    ({ profile: found, holder } = await findProfile(source));
    // After the find, so the switcher lists a chart a can't-keep window's link just carried in.
    listed = await source.list();
  } catch (error) {
    console.error('yuhd: the profiles on this device could not be read', error);
    // A later open connects again rather than asking the connection that just failed.
    storeReady = null;
    if (run !== chartRun) return;
    status = 'unreadable';
    if (moved) void focusHeading();
    return;
  }
  if (run !== chartRun) return;
  profiles = listed;
  chartStore = holder;
  profile = found === 'damaged' ? null : found;
  if (found === 'damaged') status = 'damaged';
  else if (!found) status = 'missing';
  if (moved) void focusHeading();
  if (found === 'damaged' || !found) return;
  const target = chartTarget(hash());
  light(target.kind === 'profile' ? target.lit : null);
  await remember(source, found, holder === source);
  if (run !== chartRun) return;
  // The open's own run: an edit from another tab that arrived while the page remembered the chart may still land.
  await compute(first, run);
}

/** On the page's first open, a chart the engine must work out waits for the load event; a current saved one shows at once. */
async function compute(first = false, claimed?: number): Promise<void> {
  const current = profile;
  const source = chartStore;
  // Only a compute that runs claims a run: one with nothing to work on must not stop an open still on its way.
  if (!current || !source) return;
  const run = claimed ?? ++chartRun;
  // Switching to another chart and back passes the profile check, so the run tells the first visit's work apart.
  const superseded = (): boolean => run !== chartRun || profile?.id !== current.id;
  failure = '';
  const needsEngine = !current.envelope || needsRecompute(current, engineVersion);
  status = needsEngine ? 'computing' : 'ready';
  try {
    if (needsEngine && first) await afterLoad();
    if (superseded()) return;
    const opened = await openChart(current, { engine, store: source, engineVersion });
    if (superseded()) return;
    if (!opened) {
      // Null with no newer run means the engine was stopped under this one, and no other answer is coming.
      console.warn('yuhd: the engine stopped before it worked out the chart');
      failure = 'The chart engine stopped before it worked out your charts. Try again.';
      status = 'failed';
      return;
    }
    const worked = opened.profile.envelope;
    const refused =
      !opened.saved && (await browserRefused(source, current.id, (stored) => ({ ...stored, envelope: worked })));
    if (superseded()) return;
    profile = opened.profile;
    recomputed = opened.recomputedWith ? recomputedLine(opened.recomputedWith) : null;
    if (refused) notice = CHART_REFUSED;
    else if (notice === CHART_REFUSED) notice = '';
    status = 'ready';
    void refreshNow(opened.profile, true);
  } catch (error) {
    if (superseded()) return;
    failure = engineFailureMessage(error);
    status = 'failed';
  }
}

/** Timing as of now and the sky's bodies, both from the engine; a stale answer leaves the newer request to finish. */
async function refreshNow(current: ChartProfile, first: boolean): Promise<void> {
  // Each refresh supersedes the ones before it: the first waits for the load event, and a convention change can start
  // and finish a newer one in the meantime, whose answer must not be replaced by the older conventions' answer.
  const run = ++nowRun;
  nowState = 'working';
  nowFailure = '';
  if (first) await afterLoad();
  if (run !== nowRun) return;
  try {
    const [report, placed] = await Promise.all([
      timingNow(engine, current.envelope, now()),
      skyPositions(engine, current.envelope),
    ]);
    if (run !== nowRun || profile?.id !== current.id) return;
    if (placed) positions = placed;
    if (report) timing = report;
    if (report && placed) {
      nowState = 'ready';
      return;
    }
    // Null means the engine was stopped under this request; as the newest one, no other answer is coming.
    console.warn('yuhd: the engine stopped before it worked out where you are now');
    nowFailure = 'The chart engine stopped before it worked out where you are now. Try again.';
    nowState = 'failed';
  } catch (error) {
    if (run !== nowRun || profile?.id !== current.id) return;
    nowFailure = engineFailureMessage(error);
    nowState = 'failed';
  }
}

/** New conventions make the report about now out of date: it goes at once, so it is never read against the new chart. */
function conventionsChangedNow(changed: ChartProfile): void {
  timing = null;
  void refreshNow(changed, false);
}

function retry(): void {
  engine.reset();
  void compute();
}

function retryNow(): void {
  const current = profile;
  engine.reset();
  if (current?.envelope) void refreshNow({ ...current, envelope: current.envelope }, false);
}

/** Another tab added, renamed, changed or deleted a profile: catch up, recomputing only a chart that no longer holds. */
async function refreshProfiles(): Promise<void> {
  const run = chartRun;
  const source = store;
  const holder = chartStore ?? source;
  const current = profile;
  if (!source || !holder) return;
  try {
    const listed = await source.list();
    const fresh = current ? await holder.get(current.id) : undefined;
    // An open or a recompute that started meanwhile reads the store itself, and its profile is not this one's to replace.
    if (run !== chartRun || profile?.id !== current?.id) return;
    profiles = listed;
    if (!current) return;
    if (!fresh) {
      profile = null;
      status = 'missing';
      void focusHeading(true);
      return;
    }
    if (fresh.updatedAt === current.updatedAt && fresh.label === current.label) return;
    const inputChanged = !sameInput(fresh.input, current.input);
    if (inputChanged || needsRecompute(fresh, engineVersion)) {
      // An edit of the birth details drops the chart: nothing on screen still holds for the new birth moment.
      clearNow();
      recomputed = null;
      profile = fresh;
      void compute();
      return;
    }
    const conventionsChanged = JSON.stringify(fresh.conventions) !== JSON.stringify(current.conventions);
    profile = fresh;
    if (conventionsChanged && fresh.envelope) conventionsChangedNow({ ...fresh, envelope: fresh.envelope });
  } catch (error) {
    console.warn('yuhd: another tab changed the profiles and this one could not catch up', error);
    notice = "Another tab changed your profiles, and this page couldn't catch up. Reload to see the change.";
  }
}

/** The switcher's links change only the fragment, so the page opens whatever the fragment names now. */
function reopen(): void {
  if (forgotten) return;
  const target = chartTarget(hash());
  if (target.kind === 'active') return;
  if (target.kind === 'profile' && target.id === profile?.id) {
    light(target.lit);
    return;
  }
  selected = 'sun';
  void open({ moved: true });
}

async function choose(system: ConventionSystem, field: string, value: string | number): Promise<void> {
  const current = profile;
  const source = chartStore;
  if (!current?.envelope || !source || busy) return;
  busy = true;
  notice = '';
  conventionNote = '';
  try {
    const conventions = withChoice(current.conventions, system, field, value);
    const changed = await changeConventions({ ...current, envelope: current.envelope }, conventions, {
      engine,
      store: source,
      now,
    });
    if (profile?.id !== current.id) return;
    if (!changed) {
      // The engine was stopped under the change (Try again resets it), or a recompute replaced it: nothing was made.
      conventionNote = 'The chart engine stopped before it made that change. Choose again.';
      return;
    }
    const worked = changed.profile.envelope;
    const refused =
      !changed.saved &&
      (await browserRefused(source, current.id, (stored) => ({ ...stored, conventions, envelope: worked })));
    if (profile?.id !== current.id) return;
    profile = changed.profile;
    if (refused) {
      // What the page holds differs from what the device keeps: the line under the name says so too.
      notice = "This browser didn't let the page keep that change. It lasts until you close the page.";
      conventionNote = notice;
    }
    conventionsChangedNow(changed.profile);
  } catch (error) {
    if (profile?.id === current.id) conventionNote = engineFailureMessage(error);
  } finally {
    busy = false;
  }
}

async function setStyle(next: ChartStyle): Promise<void> {
  style = next;
  try {
    await store?.setSetting('jyotishStyle', next);
  } catch (error) {
    console.warn('yuhd: the chart style could not be remembered', error);
    notice = "This browser didn't let the page remember that chart style. It lasts until you close the page.";
  }
}

/** The chart's profile as a file, with its kept readings; if they can't be read, the profile alone. */
async function exportProfile(): Promise<void> {
  const current = profile;
  if (!current) return;
  let readings: ReadingRecord[] = [];
  try {
    readings = (await chartStore?.readings(current.id)) ?? [];
  } catch (error) {
    notice = "This browser didn't let the page read your readings, so the file holds your chart without them.";
    console.warn('yuhd: the readings could not be read for an export', error);
  }
  download(exportFileName(now()), exportProfiles([current], now(), readings));
}

async function openConventions(): Promise<void> {
  conventionsOpen = true;
  await tick();
  document.getElementById('conventions')?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
}

function skipToCharts(event: MouseEvent): void {
  // The fragment names the profile, so the skip link moves focus instead of changing it.
  event.preventDefault();
  const charts = document.getElementById('charts');
  charts?.focus();
  charts?.scrollIntoView({ block: 'start' });
}

// A scrollbar that comes or goes resizes the hero with no window resize; content that moves leaves threads behind.
$effect(() => {
  const observed = [hero, main].filter((node) => node !== null);
  if (observed.length === 0) return;
  const observer = new ResizeObserver(() => {
    measureView();
    threadsDue += 1;
  });
  for (const node of observed) observer.observe(node);
  return () => observer.disconnect();
});

// The words grow with a notice or a recompute line, and wrap anew at another width; the guard measures them again.
$effect(() => {
  if (!who) return;
  const observer = new ResizeObserver(measureWords);
  observer.observe(who);
  return () => observer.disconnect();
});

/** The page has settled once it has kept its size this long. */
const LIT_QUIET_MS = 1500;
/** However long the page keeps changing, the row is let go after this. */
const LIT_HOLD_MAX_MS = 30_000;
const OWN_SCROLLS = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;

/**
 * Safari doesn't anchor its scroll, so a figure that finishes drawing above a lit row after the jump would push the
 * row out of view. Until the page has kept its size for a moment, however slowly the device draws, a row pushed out
 * comes back; any scroll of the visitor's own lets it go.
 */
function holdInView(row: Element): () => void {
  const observer = new ResizeObserver(() => {
    const box = row.getBoundingClientRect();
    if (box.top < 0 || box.bottom > innerHeight) row.scrollIntoView({ block: 'center', behavior: 'instant' });
    clearTimeout(quiet);
    quiet = setTimeout(release, LIT_QUIET_MS);
  });
  const release = (): void => {
    observer.disconnect();
    clearTimeout(quiet);
    clearTimeout(longest);
    for (const scroll of OWN_SCROLLS) removeEventListener(scroll, release);
  };
  let quiet = setTimeout(release, LIT_QUIET_MS);
  const longest = setTimeout(release, LIT_HOLD_MAX_MS);
  for (const scroll of OWN_SCROLLS) addEventListener(scroll, release, { passive: true });
  observer.observe(document.body);
  return release;
}

// A lit placement's first row comes into view once: after the charts, after right now, which may hold it, and after
// the fonts, which move the rows as they load. A link's jump to one row is instant, so nothing can cut it short.
$effect(() => {
  const id = litId;
  if (!id || status !== 'ready' || nowState === 'working' || litShown === id) return;
  void tick()
    .then(() => document.fonts.ready)
    .then(() => {
      const row = document.querySelector('[data-cited]');
      if (!row || litShown === id) return;
      litShown = id;
      // Instant, as the site otherwise scrolls smoothly: the hold's quiet counts from here, so the row must land now.
      row.scrollIntoView({ block: 'center', behavior: 'instant' });
      releaseLit = holdInView(row);
    });
});

onMount(() => {
  meanings();
  hidden = document.hidden;
  let frame = 0;
  const scroll = (): void => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      bandShown = hero ? hero.getBoundingClientRect().bottom < 40 : false;
    });
  };
  const visibility = (): void => {
    hidden = document.hidden;
  };
  addEventListener('resize', measureView);
  addEventListener('scroll', scroll, { passive: true });
  document.addEventListener('visibilitychange', visibility);
  addEventListener('hashchange', reopen);
  const stopListening = onProfilesChange((change) => {
    if (forgotten) return;
    if (change.type === 'profiles-changed') {
      void refreshProfiles();
      return;
    }
    // Forgetting everything is a promise: this tab goes home, and never writes the profile it held back.
    forgotten = true;
    navigate('/#forgotten');
  });
  void document.fonts.ready.then(() => {
    threadsDue += 1;
    measureWords();
  });
  void open({ first: true });
  return () => {
    removeEventListener('resize', measureView);
    removeEventListener('scroll', scroll);
    document.removeEventListener('visibilitychange', visibility);
    removeEventListener('hashchange', reopen);
    stopListening();
    releaseLit();
    cancelAnimationFrame(frame);
    cancelAnimationFrame(panFrame);
  };
});
</script>

<a class="skip" href="#charts" onclick={skipToCharts}>Skip to the charts</a>
<div class="chart-page" class:paused={hidden}>
  <div class="small-viewport" aria-hidden="true" bind:this={smallViewport}></div>
  <ChartNav {profile} {profiles} keeps={deviceKeeps} kept={keeps} />
  {#if status === 'damaged'}
    <main class="missing">
      <h1 tabindex="-1">This link to a chart is damaged, so it can't be opened.</h1>
      <p>Open it again from where you found it, or <a href="/#yours">read your sky</a> to make a new one.</p>
    </main>
  {:else if status === 'unreadable'}
    <main class="missing">
      <h1 tabindex="-1">This browser didn't let the page read your profiles.</h1>
      <p>Reload and try again.</p>
    </main>
  {:else if status === 'missing'}
    <main class="missing">
      <h1 tabindex="-1">We couldn't find that chart on this device.</h1>
      <p>
        It may have been deleted here, or kept in another browser. <a href="/#yours">Read your sky</a> to make one, or
        open <a href="/profiles">your profiles</a>.
      </p>
    </main>
  {:else if profile && sky && layout}
    <SkyBand
      positions={envelope ? positions : null}
      {selected}
      shown={bandShown && envelope !== null}
      width={pageWidth}
      phone={layout.phone}
      {still}
      onselect={select}
      bind:dot={bandDot}
    />
    <main bind:this={main}>
      <BirthSky
        {sky}
        {layout}
        {envelope}
        {selected}
        failed={status === 'failed'}
        {still}
        label={skyLabel(profile.details, profile.input, sky.daylight)}
        {ayanamsa}
        onselect={select}
        onpan={panBy}
        bind:marker
        bind:element={hero}
      >
        <ChartWho
          name={displayName(profile)}
          birthLine={line}
          conventionsLong={envelope ? conventionsLine(envelope, profile.conventions) : ''}
          conventionsShort={envelope ? conventionsSummary(envelope, profile.conventions) : ''}
          warnings={envelope ? warningLines(envelope, profile.details) : []}
          {recomputed}
          {notice}
          {keeps}
          fromLink={deviceKeeps && !keeps}
          daylight={sky.daylight}
          onexport={() => void exportProfile()}
          onconventions={openConventions}
          bind:element={who}
        />
      </BirthSky>
      <p class="working" role="status">{#if status === 'computing'}Working out your charts…{/if}</p>
      <EngineFailure
        title="Your charts couldn't be worked out."
        message={status === 'failed' ? failure : ''}
        {keeps}
        onretry={retry}
      />
      {#if envelope && link && metas}
        <Readings title={readingsTitle(link)} readings={readingsFor(envelope, facts, link)}>
          <BodyRow {links} {selected} onselect={select} />
        </Readings>
        <NowStrip strip={nowState === 'ready' ? strip : null} working={nowState === 'working'} cited={litId}>
          <EngineFailure
            title="Where you are now couldn't be worked out."
            message={nowFailure}
            {keeps}
            onretry={retryNow}
          />
        </NowStrip>
        <div id="charts" class="charts" tabindex="-1">
          <section class="chart" aria-labelledby="{uid}-hd">
            <div class="chart-head">
              <h2 id="{uid}-hd" class="title" data-thread-part>Human Design</h2>
              <p class="meta" data-thread-part><HanText text={metas.humanDesign} /></p>
            </div>
            <div class="chart-body">
              <div class="fig-col">
                <Gather {still} seed={11} duration={CHART_GATHER_MS}>
                  <Bodygraph {envelope} {selected} phone={layout.phone} {still} onselect={select} />
                </Gather>
              </div>
              {#if humanDesignFacts}<FactsList group={humanDesignFacts} folds={FOLDS['human-design']} {lit} {cited} />{/if}
            </div>
          </section>
          <section class="chart" aria-labelledby="{uid}-jy">
            <div class="chart-head">
              <h2 id="{uid}-jy" class="title" data-thread-part>Jyotish</h2>
              <p class="meta" data-thread-part><HanText text={metas.jyotish} /></p>
            </div>
            <div class="jy-controls">
              <div class="seg" role="group" aria-label="Divisional chart">
                {#each VARGAS as v (v)}
                  <button type="button" data-thread-part aria-pressed={varga === v} onclick={() => (varga = v)}>{v.toUpperCase()}</button>
                {/each}
              </div>
              <div class="seg" role="group" aria-label="Chart style">
                <button type="button" data-thread-part aria-pressed={style === 'south'} onclick={() => setStyle('south')}>South Indian</button>
                <button type="button" data-thread-part aria-pressed={style === 'north'} onclick={() => setStyle('north')}>North Indian</button>
              </div>
            </div>
            <div class="chart-body">
              <div class="fig-col">
                <Gather {still} seed={23} duration={CHART_GATHER_MS}>
                  <RasiChart {envelope} {varga} {style} {selected} phone={layout.phone} {still} onselect={select} />
                </Gather>
              </div>
              {#if jyotishFacts}<FactsList group={jyotishFacts} folds={FOLDS.jyotish} {lit} {cited} />{/if}
            </div>
          </section>
          <section class="chart" aria-labelledby="{uid}-bz">
            <div class="chart-head">
              <h2 id="{uid}-bz" class="title" data-thread-part>BaZi</h2>
              {#if metas.bazi}<p class="meta" data-thread-part><HanText text={metas.bazi} /></p>{/if}
            </div>
            <div class="chart-body">
              <div class="fig-col">
                <Gather {still} seed={37} duration={CHART_GATHER_MS}>
                  <BaziFigure {envelope} {selected} now={now()} />
                </Gather>
              </div>
              {#if baziFacts}<FactsList group={baziFacts} folds={FOLDS.bazi} {lit} {cited} />{/if}
            </div>
          </section>
          <ConventionsPanel {envelope} {busy} status={conventionNote} bind:open={conventionsOpen} onchoose={choose} />
        </div>
      {/if}
    </main>
    <ThreadsLayer
      {hero}
      {marker}
      {bandDot}
      {bandShown}
      phone={layout.phone}
      {still}
      paused={hidden}
      redraw={`${selected}:${varga}:${style}:${status}:${nowState}:${threadsDue}:${notice}:${recomputed}`}
    />
  {/if}
</div>

<style>
  .skip {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .skip:focus {
    position: fixed;
    z-index: 30;
    top: 12px;
    left: 12px;
    width: auto;
    height: auto;
    clip-path: none;
    color: var(--arc);
  }

  .chart-page {
    position: relative;
  }

  .small-viewport {
    position: fixed;
    top: 0;
    left: 0;
    width: 1px;
    height: 100svh;
    visibility: hidden;
    pointer-events: none;
  }

  .missing {
    display: grid;
    gap: 24px;
    max-width: 680px;
    padding: clamp(120px, 14vw, 200px) var(--gutter) clamp(80px, 12vw, 168px);
  }

  .missing h1 {
    font-size: clamp(40px, 5vw, 72px);
    font-weight: 300;
    line-height: 1;
    letter-spacing: -0.015em;
  }

  .missing h1:focus:not(:focus-visible) {
    outline: none;
  }

  .missing p {
    max-width: 58ch;
    color: var(--ink-2);
  }

  .working {
    padding: 40px var(--gutter);
    font-style: italic;
    color: var(--ink-2);
  }

  .working:empty {
    padding: 0;
  }

  .charts {
    padding: 0 var(--gutter) clamp(80px, 10vw, 140px);
  }

  .charts:focus {
    outline: none;
  }

  .chart {
    padding-top: clamp(80px, 11vw, 160px);
  }

  .chart-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 6px 22px;
    padding-top: 18px;
    border-top: 1px solid var(--ink-4);
  }

  .title {
    margin: 0;
    font-size: clamp(36px, 3.8vw, 54px);
    font-weight: 320;
    line-height: 1.02;
    letter-spacing: -0.01em;
  }

  .meta {
    margin: 0;
    font-family: var(--face-caps);
    font-size: 14px;
    font-weight: 520;
    line-height: 1.4;
    letter-spacing: 0.14em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  .chart-body {
    display: grid;
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
    gap: clamp(32px, 5vw, 96px);
    align-items: start;
    margin-top: 28px;
  }

  .fig-col {
    position: sticky;
    top: 76px;
  }

  .jy-controls {
    display: flex;
    flex-wrap: wrap;
    gap: 10px 36px;
    margin-top: 20px;
  }

  .seg {
    display: inline-flex;
    gap: 18px;
  }

  .seg button {
    padding: 4px 0;
    border: 0;
    border-bottom: 1px solid transparent;
    background: none;
    font: inherit;
    font-size: 18px;
    font-style: italic;
    color: var(--ink-3);
    cursor: pointer;
  }

  .seg button:hover {
    color: var(--ink);
  }

  .seg button[aria-pressed='true'] {
    border-bottom-color: var(--arc);
    color: var(--ink);
  }

  @media (max-width: 860px) {
    .chart-body {
      grid-template-columns: 1fr;
    }

    .fig-col {
      position: static;
    }
  }
</style>
