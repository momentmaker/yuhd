<script lang="ts">
import type { ChartEnvelope, TimingReport } from '@yuhd/engine';
import { ENGINE_VERSION } from '@yuhd/engine/version';
import { onMount, tick, untrack } from 'svelte';
import placesUrl from '../../data/places.json?url';
import type { EclipticPositions } from '../../lib/chart/birth-sky';
import { chartLights, chartTarget, litHref } from '../../lib/chart/chart-link';
import { openChart, skyAt, skyPositions, timingNow } from '../../lib/chart/chart-session';
import { birthDate } from '../../lib/chart/header-text';
import type { SkyBody } from '../../lib/chart/links';
import { startMeanings } from '../../lib/chart/meanings';
import { PHONE_MAX_WIDTH } from '../../lib/chart/sky-view';
import { type Belonging, belongingIds } from '../../lib/earth/belonging';
import { bornIn, type Earth, earthOf } from '../../lib/earth/earth-session';
import type { EarthBody } from '../../lib/earth/strong-lines';
import { engineFailureMessage } from '../../lib/engine/engine-messages';
import { type EngineHandle, engineHandle } from '../../lib/engine/engine-store';
import { MARK_PATHS, MARK_SUN, MARK_VIEW_BOX } from '../../lib/mark';
import { type Place as City, loadPlaces, type PlaceIndex } from '../../lib/places/places';
import { bandOf, citedBodies, movingBodies } from '../../lib/reading/band';
import { bookOf, citationsOf, LAST_PAGE, pageTitles } from '../../lib/reading/book';
import { checkCitations, countCitations, readingIds } from '../../lib/reading/citations';
import { constellationOf } from '../../lib/reading/constellation';
import { downloadName } from '../../lib/reading/download';
import {
  askCode,
  type FreeRefusal,
  type FreeStatus,
  type FreeToken,
  freeStatus,
  streamFree,
  verifyCode,
} from '../../lib/reading/free/api';
import {
  asked as askedOnce,
  type FreeKept,
  freeKeptFor,
  freeLeft,
  keepFree,
  keptFrom,
  usedUp,
  without,
} from '../../lib/reading/free/kept';
import { type Check, turnstileCheck } from '../../lib/reading/free/turnstile';
import {
  followUpWords,
  freeModelName,
  freeProblemWords,
  providerName,
  readingWords,
} from '../../lib/reading/free/words';
import { chartLight, type Frontis, frontispieces } from '../../lib/reading/frontis';
import { type Block, parseReading } from '../../lib/reading/markdown';
import {
  ageOn,
  CHILD_UNDER,
  localDate,
  type ReadingRequest,
  type RequestPlaces,
  type TickId,
  VOICES,
  type Voice,
} from '../../lib/reading/menu';
import { onGlobe, type Place, placeNow, promptFacts, readingFacts } from '../../lib/reading/notes';
import { type OwnKeyChoice, ownKeyChoice } from '../../lib/reading/own-key/choice';
import { followUpWith, QUESTIONS_TITLE, threadPage, withAnswer } from '../../lib/reading/own-key/follow-ups';
import { KeyRing } from '../../lib/reading/own-key/keys';
import { adapterFor, endpointFor, listModels } from '../../lib/reading/own-key/models';
import { finishSignIn, signInCode, startSignIn } from '../../lib/reading/own-key/openrouter';
import { type AnswerEnd, answerWords, type Problem, problemWords } from '../../lib/reading/own-key/problems';
import { conversation, type Fetcher, streamReply } from '../../lib/reading/own-key/reply';
import {
  comingPages,
  endedHow,
  endedLine,
  NOT_YET,
  pageInSentence,
  shownText,
  tallyParts,
  type Writing,
  writingTally,
  written,
} from '../../lib/reading/own-key/writing';
import { buildPrompt, type PromptInput } from '../../lib/reading/prompt';
import { whatItReads } from '../../lib/reading/reads';
import { type ReadingChart, readingChart } from '../../lib/reading/rebuild';
import { newestFirst, type ReadingRecord } from '../../lib/reading/record';
import {
  answeredRecord,
  type CheckedPaste,
  checkPaste,
  earlierLines,
  ownKeyRecord,
  type PromptMade,
  pastedRecord,
  waitingRecord,
} from '../../lib/reading/session';
import { chapterLine, colophonLine } from '../../lib/reading/then-and-now';
import { yearEvents } from '../../lib/reading/time-figures';
import { announce, onProfilesChange } from '../../lib/storage/device';
import {
  displayName,
  needsRecompute,
  openProfileStore,
  type Profile,
  type ProfileStore,
} from '../../lib/storage/profiles';
import { saveBlob } from '../../lib/storage/yuhd-file';
import EngineFailure from '../chart/EngineFailure.svelte';
import Gather from '../chart/Gather.svelte';
import type { BirthEarth } from '../earth';
import BackMatter from './BackMatter.svelte';
import Contents from './Contents.svelte';
import FollowUps, { type Answering, type FreeAsking } from './FollowUps.svelte';
import FreePath from './FreePath.svelte';
import FrontisChannels from './FrontisChannels.svelte';
import FrontisChapter from './FrontisChapter.svelte';
import FrontisCharts from './FrontisCharts.svelte';
import FrontisQuestion from './FrontisQuestion.svelte';
import FrontisThen from './FrontisThen.svelte';
import FrontisYear from './FrontisYear.svelte';
import Keepsake from './Keepsake.svelte';
import Menu from './Menu.svelte';
import OwnKey, { type WriteAsked } from './OwnKey.svelte';
import PasteBack from './PasteBack.svelte';
import ReadingBand from './ReadingBand.svelte';
import ReadingBook from './ReadingBook.svelte';
import ReadingBraid from './ReadingBraid.svelte';
import ReadingConstellation from './ReadingConstellation.svelte';
import ReadingThreads from './ReadingThreads.svelte';
import { readingZip } from './reading-zip';
import WritingBook from './WritingBook.svelte';

/**
 * `/reading#<profile-id>` (spec §3): a profile's readings as a book, a new reading's menu and copy path, and paste-back.
 * The latest kept reading leads; before there is one, or when a copied prompt still waits for its reading, the menu
 * does. Everything is kept on the device. A reading or answer written with the visitor's key goes from the browser to
 * their provider; a free one sends the chart data through our Worker, which keeps none of it (free-reading spec §6).
 */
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
  copyText?: (text: string) => Promise<void>;
  printPage?: () => void;
  navigate?: (url: string) => void;
  /** Hands a file to the browser as a download. */
  download?: (name: string, file: Blob) => void;
  reload?: () => void;
  /** Puts a fragment in the address without leaving the page or adding to its history. */
  replaceHash?: (hash: string) => void;
  /** The visitor's time zone: the prompt's dates and today are theirs. */
  timeZone?: string;
  /** The keys this visit holds, and those remembered on this device (spec §7). */
  keys?: KeyRing;
  /** Reaches the providers: the browser's own fetch, a stand-in in tests. */
  fetch?: Fetcher;
  /** The address's query: OpenRouter's sign-in comes back with its code there. */
  search?: () => string;
  /** Turnstile's check for a free reading's code, loaded only when the free path is opened; a stand-in in tests. */
  check?: (into: HTMLElement, siteKey: string) => Promise<Check>;
  /** The list of cities, loaded only when "Where you belong" is chosen or read. */
  places?: () => Promise<PlaceIndex>;
};

/** The engine's downloads start after the page has loaded, so they never compete with its first paint. */
function whenLoaded(): Promise<void> {
  if (document.readyState === 'complete') return Promise.resolve();
  return new Promise((resolve) => addEventListener('load', () => resolve(), { once: true }));
}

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
  copyText = (text: string) => navigator.clipboard.writeText(text),
  printPage = () => print(),
  navigate = (url: string) => location.assign(url),
  download = saveBlob,
  reload = () => location.reload(),
  replaceHash = (fragment: string) => history.replaceState(history.state, '', fragment),
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
  keys = new KeyRing(),
  fetch: fetcher = (request: Request, init?: RequestInit) => globalThis.fetch(request, init),
  search = () => location.search,
  check = turnstileCheck,
  places: loadCities = () => loadPlaces(placesUrl),
}: Props = $props();

const CHECKING = "Checking this reading's tags on this device…";
const CANT_CHECK = "This device couldn't rebuild the chart this reading was written for, so its tags weren't checked.";
const ASK_WAITS = 'Ask waits while this device rebuilds the chart this reading was written for.';
const CANT_ASK =
  "This device couldn't rebuild the chart this reading was written for, so it can't be asked about here.";
const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;
/** The Worker's answers that end a free reading's chance to be written: anything else may pass, and its token is held. */
const SPENT: ReadonlySet<string> = new Set(['written', 'token', 'expired', 'paused', 'chart', 'request', 'origin']);
const FREE_CLOSED =
  'A free reading’s questions can be asked for 7 days after it was written, on the device that asked for it. To ask more, paste your own key under A new reading.';
/** How long a copied prompt keeps the menu in front: a visitor back within a day has come to paste its reading. */
const WAITING_LEADS_MS = 86_400_000;
const KEPT_NOTE =
  "Kept on this device. This browser may clear what this site keeps if you don't visit for a while (Safari does after 7 days), so print the keepsake or export your profile to keep a copy.";
const STOPPED = 'The chart engine stopped before it worked out your charts. Try again.';
/** A page's figure gathers faster than the chart page's: a turn should feel like a page, not a wait. */
const FIGURE_GATHER_MS = 1100;

type Status = 'loading' | 'unreadable' | 'missing' | 'computing' | 'ready' | 'failed';
let store = $state.raw<ProfileStore | null>(null);
let profile = $state.raw<Profile | null>(null);
let envelope = $state.raw<ChartEnvelope | null>(null);
let timing = $state.raw<TimingReport | null>(null);
/** The birth sky's bodies on the Sun's path, for the band; the page works without them. */
let positions = $state.raw<EclipticPositions | null>(null);
/** The sky the day the open reading was written, for "Then and now": asked for when that page opens. */
let daySky = $state.raw<{ utc: string; positions: EclipticPositions } | null>(null);
let dayAsked: string | null = null;
/** The engine answers only the newest request of a kind, so the band's sky and a reading's day each wait their turn. */
let skyTurn: Promise<unknown> = Promise.resolve();
let view = $state(0);
/** The questions chosen on the menu, for the band to light what they will read. */
let menuTicks = $state<TickId[]>([]);
/** The menu's voice and question, kept here so they outlast the menu while a reading is written. */
let menuVoice = $state<Voice>('gentle');
let menuQuestion = $state('');
const NO_PLACES: RequestPlaces = { home: null, wonder: [] };
let menuPlaces = $state.raw<RequestPlaces>(NO_PLACES);
/** What "Where you belong" needs, loaded the first time it is chosen or read: the cities, and what draws the globe. */
type EarthKit = { cities: PlaceIndex; parts: typeof import('../earth') };
let earthKit = $state.raw<EarthKit | null>(null);
let kitAsked: Promise<EarthKit> | null = null;
/** The menu's birth sky over the Earth, with the chart and places it was worked out for. */
let menuEarth = $state.raw<{ earth: Earth; chart: ChartEnvelope; places: RequestPlaces } | null>(null);
/** It couldn't be worked out, so a prompt goes without it, and says so. */
let menuEarthOut = $state(false);
/** The open reading's own, from the birth it was written for; `earth` is null when it couldn't be worked out. */
let openEarth = $state.raw<{ reading: string; earth: Earth | null } | null>(null);
const ownEarths = new Map<string, Promise<Earth | null>>();
let earthFigure = $state<ReturnType<typeof BirthEarth> | null>(null);
let earthBody = $state<EarthBody | null>(null);
let earthEvery = $state(false);
let status = $state<Status>('loading');
let failure = $state('');
let trouble = $state('');
let readings = $state.raw<ReadingRecord[]>([]);
let openId = $state<string | null>(null);
let page = $state(0);
let visited = $state.raw<ReadonlySet<number>>(new Set([0]));
let pasted = $state(false);
/** The bodies a checked paste cites, which the band lights while it waits to be kept. */
let pastedBodies = $state.raw<readonly SkyBody[]>([]);
let notice = $state<string | null>(null);
let unchecked = $state.raw<ReadonlySet<string>>(new Set());
/** Prompts rebuilt for readings whose own can't name their facts: one from a file, or pasted with none, by ID. */
let rebuilt = $state.raw<ReadonlyMap<string, string>>(new Map());
/** Each such reading's chart, asked for once a visit. */
const ownCharts = new Map<string, Promise<ReadingChart | null>>();
/** Readings this browser refused to save, held for the visit so a re-read of the store doesn't drop them. */
let held = $state.raw<ReadingRecord[]>([]);
let book = $state<ReturnType<typeof ReadingBook> | null>(null);
let forgotten = false;
/** What writes a reading: the visitor's own key, or a free reading's token, the Worker asking with the server's key. */
type Writer = { kind: 'own'; asked: WriteAsked } | { kind: 'free'; token: FreeToken };
/** A reading being written: what writes it, the chart data and prompt it is written from, its words so far, its Stop. */
type Asking = {
  writer: Writer;
  request: ReadingRequest;
  input: PromptInput;
  prompt: string;
  made: PromptMade;
  state: Writing;
  stop: AbortController;
};
let asking = $state.raw<Asking | null>(null);
let writingPage = $state(0);
/** The provider and model last chosen on this device, so the next visit starts from them. */
let ownChoice = $state.raw<OwnKeyChoice | null>(null);
/** A key's models are listed, so Write my reading has the Ember and Copy prompt turns quiet (comps decision 5). */
let ownReady = $state(false);
/** What went wrong before a reading's first word, and with which provider, shown under Write my reading. */
let ownProblem = $state.raw<{ preset: string; problem: Problem } | null>(null);
/** A key is held for the last choice: the own-key section leads the menu's foot. */
let keyLeads = $state(false);
/** The answer to a follow-up being written, or the last one's problem (spec §7, comps decision 11). */
let followAnswer = $state.raw<Answering | null>(null);
let followStop: AbortController | null = null;
/** The question in "Your questions"' box, kept here so a page turn keeps it. */
let followDraft = $state('');
/** Free readings as the Worker last said they stand; null while they are off or out of reach (free-reading spec §2). */
let freeNow = $state.raw<FreeStatus | null>(null);
/** A verified free reading that couldn't start, held to be written again, and why it didn't start. */
let freeHeld = $state.raw<FreeToken | null>(null);
let freeProblem = $state<string | null>(null);
/** The free path is open, so its button holds the Ember and Copy prompt turns quiet. */
let freeActive = $state(false);
/** A reading with the key wrote no words, so the own-key section takes focus once it is ready again. */
let ownComeBack = $state(false);
/** The path the visitor turned to last, which holds the Ember when a key's models and the free path both show. */
let lastTurned = $state<'own' | 'free'>('own');
const freeShows = $derived(freeActive || freeHeld !== null);
const ownLeads = $derived(ownReady && (lastTurned === 'own' || !freeShows));
const freeLeads = $derived(freeShows && !ownLeads);
/** Free readings' tokens and charts, kept on this device for their questions' 7 days (free-reading spec §2 step 5). */
let freeKept = $state.raw<FreeKept[]>([]);

const today = $derived(localDate(now(), timeZone));
const age = $derived(profile ? ageOn(profile.details.date, today) : 0);
const child = $derived(age < CHILD_UNDER);
const ready = $derived(status === 'ready' && envelope !== null && timing !== null);
const here = $derived<ReadonlySet<string>>(envelope && timing ? new Set(readingIds(envelope, timing)) : new Set());
/** The IDs the chart page can light, so a note links only to a chart with its placement lit. */
const lights = $derived<ReadonlySet<string>>(envelope && timing ? chartLights(envelope, timing) : new Set());
const belongs = $derived(menuTicks.includes('belong') && !child);
/** The map the menu's request goes with: none while it is being worked out, or when it couldn't be. */
const menuBelonging = $derived<Belonging | null>(
  belongs && menuEarth !== null && menuEarth.chart === envelope && menuEarth.places === menuPlaces
    ? menuEarth.earth.belonging
    : null,
);
/** A prompt waits for its map, so it never goes without one that is a moment away. */
const canAsk = $derived(ready && (!belongs || menuBelonging !== null || menuEarthOut));
const kept = $derived(readings.filter((r) => r.state === 'kept'));
const waiting = $derived(readings.filter((r) => r.state === 'waiting'));
const open = $derived(kept.find((r) => r.id === openId) ?? null);
/** The chart's facts as a prompt states them, for a reading pasted with no prompt of its own. */
const chartPrompt = $derived(
  envelope && timing && profile
    ? buildPrompt({
        envelope,
        timing,
        request: { ticks: [], voice: 'gentle', question: '', child },
        age,
        today,
        timeZone,
        conventions: profile.conventions,
        returning: false,
      })
    : '',
);
const openIds = $derived(open?.ids ? new Set(open.ids) : null);
const openBook = $derived(open ? bookOf(parseReading(open.text, openIds ?? new Set())) : null);
const foundIn = (blocks: readonly Block[]): string[] =>
  citationsOf(blocks).flatMap((c) => (c.status === 'found' ? [c.id] : []));
/**
 * The prompt that names a kept reading's facts: its own when it was made on this device; for one from a file, whose
 * prompt is the file's, or one pasted with none, the prompt rebuilt for its own chart and moment, once it is.
 */
const promptOf = (reading: ReadingRecord): string | null =>
  (reading.imported ? null : reading.prompt) ?? rebuilt.get(reading.id) ?? null;
const openPrompt = $derived(open ? promptOf(open) : null);
/**
 * The reading's thread as a page, for the keepsake, its tags checked against the reading's IDs; for a reading this
 * device couldn't check, against none, which the keepsake prints as unchecked.
 */
const openThread = $derived(open ? threadPage(open.thread, openIds ?? new Set(), timeZone) : null);
const openFacts = $derived(
  open && openBook
    ? readingFacts(
        openPrompt,
        // A reading whose own chart is still being rebuilt is named by its IDs alone, never by today's chart.
        openPrompt === null ? '' : chartPrompt,
        foundIn([...openBook.pages, ...(openThread ? [openThread] : [])].flatMap((p) => p.blocks)),
      )
    : new Map(),
);
/** What the open reading's next question is asked with: its own key, or the visitor's choice; null with no key. */
const openAsking = $derived(open ? followUpWith(open, ownChoice, keys) : null);
/** A free reading's token and chart, while its questions are open on this device. */
const openFree = $derived(open?.source.path === 'free' ? freeKeptFor(freeKept, open.id, now()) : null);
/**
 * A free reading's questions, asked of its model, free, while they last (spec §2 step 5), counted as the Worker counts
 * them; once they are used, a key the visitor holds asks the next (the final review).
 */
const openFreeAsking = $derived<FreeAsking | null>(
  openFree && (freeLeft(openFree) > 0 || !openAsking)
    ? {
        free: true,
        provider: openFree.provider,
        name: freeModelName(openFree.provider, openFree.model),
        left: freeLeft(openFree),
      }
    : null,
);
/** Why a free reading can't be asked about here, with no key either: its 7 days are over, or it was asked elsewhere. */
const openClosed = $derived(open?.source.path === 'free' && !openFree && !openAsking ? FREE_CLOSED : null);
/** Why the open reading can't be asked about yet, or on this device at all; null once its prompt and IDs are ready. */
const openWaits = $derived(
  !open || (openPrompt !== null && open.ids !== null)
    ? null
    : unchecked.has(open.id) || status === 'failed'
      ? CANT_ASK
      : ASK_WAITS,
);
const writingIds = $derived(asking ? new Set(asking.made.ids) : new Set<string>());
const writingBook = $derived(asking ? bookOf(parseReading(shownText(asking.state.text), writingIds)) : null);
const writingLive = $derived(asking !== null && asking.state.ended === null && asking.state.problem === null);
const writingFacts = $derived(
  asking && writingBook
    ? readingFacts(asking.prompt, chartPrompt, foundIn(writingBook.pages.flatMap((p) => p.blocks)))
    : new Map(),
);
/** Today's chart as the prompt words it, for what the menu's questions will read. */
const chartFacts = $derived(promptFacts(chartPrompt));
/**
 * The page's bodies; "Then and now" lights those whose moments the reading cites; the menu, what its choices read, or
 * once a paste is checked, the bodies it cites, so its tags fly to them.
 */
const lit = $derived(
  openBook
    ? page < openBook.pages.length
      ? citedBodies(openBook.pages[page]?.blocks ?? [])
      : movingBodies(openBook.pages)
    : pasted && pastedBodies.length > 0
      ? [...pastedBodies]
      : whatItReads(menuTicks, chartFacts).bodies,
);
const band = $derived(positions && view > 0 ? bandOf(positions, lit, view) : null);
/** The constellation beside the page, grown to the page being read (the comps' decision 5). */
const constellation = $derived(constellationOf(openBook?.pages ?? [], openBook ? page : -1, positions));
const starsLine = $derived(
  !openBook
    ? 'A reading grows its constellation as you read it'
    : page >= openBook.pages.length
      ? 'Its constellation, complete'
      : `Its constellation: ${constellation.seen} of ${constellation.all} star${constellation.all === 1 ? '' : 's'} so far`,
);
const frontis = $derived(openBook && envelope ? frontispieces(openBook.pages, open?.request ?? null, envelope) : []);
/**
 * The year a reading was written for, as its own prompt gives it; none for a reading whose chart is still being
 * rebuilt, never today's year in its place (Part 1's deferred minor 6).
 */
const year = $derived(open && openPrompt ? { events: yearEvents(openPrompt), asOfUtc: open.asOfUtc } : null);
/** The found tags of a page, for the parts of its figure they light. */
const foundOn = (at: number): string[] => foundIn(openBook?.pages[at]?.blocks ?? []);
/** The open reading's globe, once it is worked out and what draws it is loaded. */
const pageEarth = $derived(openEarth !== null && openEarth.reading === open?.id ? openEarth.earth : null);
const earthOut = $derived(openEarth !== null && openEarth.reading === open?.id && openEarth.earth === null);
const name = $derived(profile ? displayName(profile) : '');
const keptOn = (record: ReadingRecord): string =>
  birthDate(localDate(new Date(record.keptAt ?? record.createdAt), timeZone));

function place(id: string): Place {
  return ready ? placeNow(id, here, lights) : 'here';
}

function href(id: string): string {
  return litHref(profile?.id ?? '', id);
}

function subFor(record: ReadingRecord): string {
  const voice = record.request ? `${VOICES[record.request.voice].label.toLowerCase()} ` : '';
  const free =
    record.source.path === 'free'
      ? `, written free by ${unbroken(freeModelName(record.source.provider, record.source.model))}`
      : '';
  const line = `A ${voice}reading of ${name}'s birth moment${free}, kept ${keptOn(record)}.`;
  const last = openBook?.pages.at(-1)?.title;
  return record.stoppedEarly && last ? `${line} Stopped early: it ends partway through ${pageInSentence(last)}.` : line;
}

/** A model's name with its version joined to it, so a line never breaks it as "Claude Opus / 5.5" (the finish review). */
const unbroken = (name: string): string => name.replace(/ (?=\d)/g, '\u00a0');
/** The model writing a reading, as its provider names it. */
const writerModel = (writer: Writer): string =>
  writer.kind === 'own' ? writer.asked.model.name : freeModelName(writer.token.provider, writer.token.model);
/** The provider writing a reading, by name. */
const writerProvider = (writer: Writer): string =>
  writer.kind === 'own' ? writer.asked.preset.name : providerName(writer.token.provider);

/** The line under a reading being written: what writes it, with whose key or free (comps decision 8). */
function writingLine(current: Asking): string {
  const { writer } = current;
  const model = writerModel(writer);
  const voice = VOICES[current.request.voice].label.toLowerCase();
  if (writer.kind === 'free') {
    return writingLive
      ? `Being written by ${unbroken(model)}, free.`
      : `A ${voice} reading of ${name}'s birth moment, written free by ${unbroken(model)}.`;
  }
  const { preset } = writer.asked;
  const by = preset.local ? `with ${preset.name} on this computer` : `with your ${preset.name} key`;
  if (writingLive) return `Being written by ${model}, ${by}.`;
  // Ended, the line says whose reading it is, in what voice, as the kept one does (comps decision 9).
  return `A ${voice} reading of ${name}'s birth moment, written by ${model} ${by}.`;
}

/** An answer being written, and a question being typed, belong to the reading they were asked of: leaving it ends them. */
function leaveReading(): void {
  followStop?.abort();
  followStop = null;
  followAnswer = null;
  followDraft = '';
}

function openReading(id: string, note: string | null = null): void {
  leaveReading();
  openId = id;
  pasted = false;
  page = 0;
  visited = new Set([0]);
  notice = note;
}

/**
 * The latest kept reading leads, unless a prompt copied within the day is newer: then the visitor is back to paste its
 * reading. One left longer doesn't keep the menu in front on every visit.
 */
function startView(list: readonly ReadingRecord[]): void {
  const latest = list.find((r) => r.state === 'kept');
  const newest = list[0];
  const back = newest?.state === 'waiting' && now().getTime() - Date.parse(newest.createdAt) < WAITING_LEADS_MS;
  if (!latest || back) {
    leaveReading();
    openId = null;
  } else openReading(latest.id);
}

/** The profile's readings as the store holds them, with any this browser refused to save. */
function withHeld(list: readonly ReadingRecord[]): ReadingRecord[] {
  const kept = held.filter((h) => h.profileId === profile?.id && !list.some((r) => r.id === h.id));
  return [...kept, ...list].sort(newestFirst);
}

async function activeProfile(source: ProfileStore): Promise<Profile | null> {
  const id = await source.setting('activeProfile');
  return id ? ((await source.get(id)) ?? null) : null;
}

/**
 * Back from OpenRouter's sign-in (spec §7): its code traded for the visitor's key, held or remembered as they asked,
 * and the code taken out of the address, which names the profile the sign-in left from. The profile to open, if any.
 */
async function backFromSignIn(): Promise<string | null> {
  const code = signInCode(search());
  if (code === null) return null;
  const finished = await finishSignIn(code, { fetch: (request) => fetcher(request) });
  if (!finished.ok) {
    trouble = finished.problem;
    replaceHash(`/reading${hash()}`);
    return null;
  }
  if (finished.remember) keys.remember('openrouter', finished.key);
  else keys.hold('openrouter', finished.key);
  if (finished.request) {
    menuTicks = [...finished.request.ticks];
    menuVoice = finished.request.voice;
    menuQuestion = finished.request.question;
    menuPlaces = finished.request.places ?? NO_PLACES;
  }
  replaceHash(`/reading#${finished.profileId}`);
  return finished.profileId;
}

/**
 * Connect OpenRouter: off to its sign-in, which comes back to this page with a code for this profile's key, and with
 * the menu's choices as they were, so the visitor needn't choose again.
 */
async function connect(remember: boolean, request: ReadingRequest): Promise<void> {
  if (!profile) return;
  try {
    navigate(await startSignIn(profile.id, `${location.origin}/reading`, { remember, request }));
  } catch (error) {
    console.warn('yuhd: the OpenRouter sign-in could not start', error);
    trouble =
      "This browser keeps nothing for the tab, so OpenRouter's sign-in couldn't come back here. Paste an OpenRouter key instead.";
  }
}

async function load(): Promise<void> {
  status = 'loading';
  const signedIn = await backFromSignIn();
  let source: ProfileStore;
  let found: Profile | null;
  let list: ReadingRecord[] = [];
  try {
    source = store ?? (await openStore());
    store = source;
    const target = chartTarget(hash());
    const wanted = signedIn ?? (target.kind === 'profile' ? target.id : null);
    found = wanted ? ((await source.get(wanted)) ?? null) : await activeProfile(source);
    if (found) list = await source.readings(found.id);
    const stored = ownKeyChoice(await source.setting('ownKey'));
    const keptBefore = await source.setting('freeReadings');
    freeKept = keptFrom(keptBefore, now());
    // What was kept past its 7 days, or in another shape, is let go on the device too (the final review).
    if (Array.isArray(keptBefore) && keptBefore.length !== freeKept.length) void changeFreeList((list) => list);
    // Back from the sign-in, the section opens on OpenRouter, on the model last chosen there or its first.
    ownChoice = signedIn
      ? { preset: 'openrouter', model: stored?.preset === 'openrouter' ? stored.model : '' }
      : stored;
    keyLeads = signedIn !== null || (ownChoice !== null && keys.key(ownChoice.preset) !== undefined);
  } catch (error) {
    console.error('yuhd: the profiles on this device could not be read', error);
    status = 'unreadable';
    return;
  }
  profile = found;
  readings = withHeld(list);
  if (!found) {
    status = 'missing';
    return;
  }
  // A chart this engine kept is drawn at once, so a reading's figure is in place before the engine answers.
  if (found.envelope && !needsRecompute(found, engineVersion)) envelope = found.envelope;
  startView(list);
  // Back from the sign-in, the menu leads, so the visitor sees the key connected.
  if (signedIn) openId = null;
  await compute(found, source);
}

async function compute(found: Profile, source: ProfileStore): Promise<void> {
  status = 'computing';
  failure = '';
  try {
    await afterLoad();
    const opened = await openChart(found, { engine, store: source, engineVersion });
    if (!opened) {
      failure = STOPPED;
      status = 'failed';
      return;
    }
    const report = await timingNow(engine, opened.profile.envelope, now());
    if (!report) {
      failure = STOPPED;
      status = 'failed';
      return;
    }
    profile = opened.profile;
    envelope = opened.profile.envelope;
    timing = report;
    status = 'ready';
    void showSky(opened.profile.envelope);
    void rebuildImported(source, found.id);
  } catch (error) {
    failure = engineFailureMessage(error);
    status = 'failed';
  }
}

function inTurn<T>(job: () => Promise<T>): Promise<T> {
  const turn = skyTurn.then(job, job);
  skyTurn = turn.catch(() => undefined);
  return turn;
}

/** The band waits for the birth sky; without it the band stays dark and the page reads on. */
async function showSky(chart: ChartEnvelope): Promise<void> {
  try {
    const placed = await inTurn(() => skyPositions(engine, chart));
    if (placed && envelope === chart) positions = placed;
  } catch (error) {
    console.warn('yuhd: the birth sky could not be placed on the band', error);
  }
}

/** "Then and now" waits for its day's sky; without it the second ring stays empty. */
async function showDay(chart: ChartEnvelope, utc: string): Promise<void> {
  try {
    const placed = await inTurn(() => skyAt(engine, chart, utc));
    if (placed && envelope === chart) daySky = { utc, positions: placed };
    // An answer the engine didn't give is asked for again the next time the page opens.
    else if (!placed) dayAsked = null;
  } catch (error) {
    console.warn("yuhd: the sky on the reading's day could not be placed", error);
    dayAsked = null;
  }
}

// Opening a reading leaves the menu: the next new reading starts with nothing chosen, as its voice and question do.
$effect(() => {
  if (openId === null) return;
  untrack(() => {
    menuTicks = [];
    menuVoice = 'gentle';
    menuQuestion = '';
    menuPlaces = NO_PLACES;
    // Drawn again with the places it starts from, so the menu shows every one that goes with its prompt.
    menuEarth = null;
  });
});

/** The cities and the globe's own code, asked for once; a failed load is asked for again the next time. */
function askKit(): Promise<EarthKit> {
  if (!kitAsked) {
    kitAsked = Promise.all([loadCities(), import('../earth')]).then(([cities, parts]) => ({ cities, parts }));
    kitAsked.then(
      (kit) => {
        earthKit = kit;
      },
      () => {
        kitAsked = null;
      },
    );
  }
  return kitAsked;
}

async function drawMenuEarth(places: RequestPlaces): Promise<void> {
  const [owner, chart, year] = [profile, envelope, timing];
  if (!owner || !chart || !year) return;
  const current = (): boolean => envelope === chart && menuPlaces === places;
  menuEarthOut = false;
  try {
    const { cities } = await askKit();
    if (!current()) return;
    const born = bornIn(owner.input, owner.details.place, cities);
    const earth = await inTurn(() =>
      earthOf(engine, cities, { envelope: chart, timing: year, conventions: owner.conventions, born, places }),
    );
    if (!current()) return;
    if (!earth) menuEarthOut = true;
    // With no line to hold them against, places lived in are not asked for, so none go with the request either.
    else if (earth.belonging.sure === 'day' && places.lived) menuPlaces = { home: places.home, wonder: places.wonder };
    else menuEarth = { earth, chart, places };
  } catch (error) {
    console.warn('yuhd: the birth sky over the Earth could not be worked out', error);
    if (current()) menuEarthOut = true;
  }
}

$effect(() => {
  const places = menuPlaces;
  if (!belongs || !ready || openId !== null) return;
  untrack(() => {
    // A new reading starts from the last one's places, so nobody names them twice.
    const before = readings.find((reading) => reading.request?.places)?.request?.places;
    if (places === NO_PLACES && before) menuPlaces = before;
    else void drawMenuEarth(places);
  });
});

const readsTheEarth = (reading: ReadingRecord): boolean => reading.request?.ticks.includes('belong') ?? false;

/** The birth sky over the Earth a reading was written for, from its own birth and places; null when it can't be. */
function earthFor(reading: ReadingRecord): Promise<Earth | null> {
  const asked = ownEarths.get(reading.id);
  if (asked) return asked;
  const pending = (async (): Promise<Earth | null> => {
    const { cities } = await askKit();
    const chart = await chartFor(reading);
    if (!chart || !profile) return null;
    const born = bornIn(reading.input, profile.details.place, cities);
    const places = reading.request?.places ?? NO_PLACES;
    return inTurn(() => earthOf(engine, cities, { ...chart, conventions: reading.conventions, born, places }));
  })().catch((error: unknown) => {
    console.warn('yuhd: the birth sky a reading was written for could not be drawn', error);
    return null;
  });
  ownEarths.set(reading.id, pending);
  void pending.then((earth) => {
    if (!earth) ownEarths.delete(reading.id);
  });
  return pending;
}

$effect(() => {
  const reading = open;
  if (!reading || !ready || !readsTheEarth(reading) || openEarth?.reading === reading.id) return;
  untrack(() => {
    void earthFor(reading).then((earth) => {
      if (openId === reading.id) openEarth = { reading: reading.id, earth };
    });
  });
});

// A line lit on one page's globe isn't still lit when the page is opened again.
$effect(() => {
  void page;
  void openId;
  untrack(() => {
    earthBody = null;
    earthEvery = false;
  });
});

/** Lights what a tag names on the page's globe; pressed in its note, it brings the globe into view. */
function showOnGlobe(id: string, go: boolean): void {
  const named = onGlobe(id);
  if (named?.kind === 'line') void earthFigure?.light(named.body, { bring: go });
  else if (named && go) void earthFigure?.stand(named.slot);
}

/** A new reading that asks where they belong, from a question about a place on a kept one's last page. */
async function askWhere(): Promise<void> {
  leaveReading();
  openId = null;
  menuTicks = ['belong'];
  await focusTitle();
}

$effect(() => {
  const utc = open?.asOfUtc;
  const chart = envelope;
  if (!utc || !chart || !openBook || page < openBook.pages.length || dayAsked === utc) return;
  dayAsked = utc;
  void showDay(chart, utc);
});

function retry(): void {
  engine.reset();
  if (profile && store) void compute(profile, store);
}

/** The chart a reading was written for, rebuilt once a visit, in turn with the page's other work for the engine. */
function chartFor(reading: ReadingRecord): Promise<ReadingChart | null> {
  const asked = ownCharts.get(reading.id);
  if (asked) return asked;
  const held = profile && envelope ? { input: profile.input, conventions: profile.conventions, envelope } : null;
  const pending = inTurn(() => readingChart(engine, reading, held));
  ownCharts.set(reading.id, pending);
  // One the engine didn't answer is asked for again the next time it is needed.
  const forget = (): void => {
    ownCharts.delete(reading.id);
  };
  pending.then((chart) => chart ?? forget(), forget);
  return pending;
}

/** A reading's prompt as yuhd would make it from the chart and moment it was written for, to name its facts. */
function rebuiltPrompt(reading: ReadingRecord, chart: ReadingChart, earth: Earth | null, owner: Profile): string {
  const then = ageOn(owner.details.date, reading.promptDate);
  return buildPrompt({
    envelope: chart.envelope,
    timing: chart.timing,
    request: reading.request ?? { ticks: [], voice: 'gentle', question: '', child: then < CHILD_UNDER },
    age: then,
    today: reading.promptDate,
    timeZone,
    conventions: reading.conventions,
    returning: false,
    ...(earth ? { belonging: earth.belonging } : {}),
  });
}

function keepRebuilt(reading: ReadingRecord, chart: ReadingChart, earth: Earth | null): void {
  if (profile) rebuilt = new Map([...rebuilt, [reading.id, rebuiltPrompt(reading, chart, earth, profile)]]);
}

const earthIfRead = (reading: ReadingRecord): Promise<Earth | null> =>
  readsTheEarth(reading) ? earthFor(reading) : Promise.resolve(null);

async function nameFacts(reading: ReadingRecord): Promise<void> {
  try {
    const chart = await chartFor(reading);
    if (chart) keepRebuilt(reading, chart, await earthIfRead(reading));
  } catch (error) {
    console.warn('yuhd: the chart a reading was written for could not be rebuilt', error);
  }
}

// A kept reading from a file, or pasted with no prompt, is named from its own chart and moment, rebuilt here.
$effect(() => {
  const reading = open;
  if (!reading || !ready || promptOf(reading) !== null) return;
  untrack(() => void nameFacts(reading));
});

/** Readings imported from a file come with no IDs: rebuild each from its own chart and moment (spec §6.2). */
async function rebuildImported(source: ProfileStore, profileId: string): Promise<void> {
  const failed = new Set(unchecked);
  for (const reading of readings.filter((r) => r.state === 'kept' && r.ids === null)) {
    try {
      const chart = await chartFor(reading);
      const earth = chart ? await earthIfRead(reading) : null;
      if (chart) keepRebuilt(reading, chart, earth);
      // Without its lines and places, a reading about them can't be told right from wrong: it stays unchecked.
      const whole = chart !== null && (earth !== null || !readsTheEarth(reading));
      const ids = whole
        ? [...readingIds(chart.envelope, chart.timing), ...(earth ? belongingIds(earth.belonging) : [])]
        : null;
      // Set on the record as it is now: one deleted meanwhile, here or in another tab, stays deleted.
      if (!ids || forgotten || !(await source.setReadingIds(reading.id, ids))) failed.add(reading.id);
    } catch (error) {
      console.warn('yuhd: an imported reading could not be checked', error);
      failed.add(reading.id);
    }
  }
  unchecked = failed;
  if (!forgotten) readings = withHeld(await source.readings(profileId));
}

/** Keeps a record, tells other tabs, and reads the profile's readings back. */
async function save(record: ReadingRecord): Promise<void> {
  if (forgotten || !store || !profile) return;
  try {
    await store.putReading(record);
    announce({ type: 'profiles-changed' });
    held = held.filter((r) => r.id !== record.id);
    trouble = '';
    readings = withHeld(await store.readings(profile.id));
  } catch (error) {
    console.error('yuhd: a reading could not be kept', error);
    trouble = "This browser didn't let the page keep it, so it lasts only until you close this page.";
    held = [record, ...held.filter((r) => r.id !== record.id)];
    readings = withHeld(readings.filter((r) => r.id !== record.id));
  }
}

/** The chart a prompt is made from, with every tag its reading may cite. */
function made(request: ReadingRequest | null = null): PromptMade | null {
  if (!profile || !envelope || !timing) return null;
  const earth = request?.ticks.includes('belong') && menuBelonging ? belongingIds(menuBelonging) : [];
  return { profile, envelope, timing, ids: [...here, ...earth], today, now: now() };
}

/** The chart data a prompt is built from: a free reading sends it, and the Worker builds the same prompt (spec §3). */
function inputFor(owner: Profile, from: PromptMade, request: ReadingRequest): PromptInput {
  return {
    envelope: from.envelope,
    timing: from.timing,
    request,
    age,
    today,
    timeZone,
    conventions: owner.conventions,
    returning: kept.length > 0,
    ...(request.ticks.includes('belong') && menuBelonging ? { belonging: menuBelonging } : {}),
  };
}

function promptFor(owner: Profile, from: PromptMade, request: ReadingRequest): string {
  return buildPrompt(inputFor(owner, from, request));
}

/** Copying or downloading saves the request as waiting (spec §3.3); the same prompt again keeps the one that waits. */
async function keepWaiting(from: PromptMade, request: ReadingRequest, prompt: string): Promise<void> {
  if (waiting[0]?.prompt !== prompt) await save(waitingRecord(from, request, prompt));
}

async function copy(request: ReadingRequest): Promise<{ copied: boolean; prompt: string }> {
  const from = made(request);
  if (!from || !profile) return { copied: false, prompt: '' };
  const prompt = promptFor(profile, from, request);
  let copied = true;
  try {
    await copyText(prompt);
  } catch {
    copied = false;
  }
  await keepWaiting(from, request, prompt);
  return { copied, prompt };
}

/** Saves the prompt with the three chart images, the Jyotish chart in the style last chosen on the chart page. */
async function downloadPrompt(request: ReadingRequest): Promise<boolean> {
  const from = made(request);
  if (!from || !profile) return false;
  const name = downloadName(displayName(profile), today);
  const prompt = promptFor(profile, from, request);
  try {
    const style = (await store?.setting('jyotishStyle')) ?? 'south';
    download(name, await readingZip(prompt, from.envelope, style, now()));
  } catch (error) {
    console.error('yuhd: the download could not be made', error);
    return false;
  }
  await keepWaiting(from, request, prompt);
  return true;
}

function checkFor(text: string, answering: ReadingRecord | null): CheckedPaste {
  const ids = answering?.ids ? new Set(answering.ids) : ready ? here : null;
  if (!ids) return { ok: false, problem: 'Working out your charts first. Try again in a moment.' };
  const result = checkPaste(text, ids);
  if (!result.ok) return result;
  const blocks = parseReading(text, ids);
  return { ...result, blocks, facts: readingFacts(answering?.prompt ?? null, chartPrompt, foundIn(blocks)) };
}

/** Keeps a checked paste: as the answer to its prompt, or against today's charts when it answers none. */
async function keep(text: string, answering: ReadingRecord | null): Promise<void> {
  const from = made();
  const record = answering ? answeredRecord(answering, text, now()) : from ? pastedRecord(text, from) : null;
  if (!record) return;
  await save(record);
  openReading(record.id, KEPT_NOTE);
  await focusTitle();
}

/**
 * Writes a reading (spec §2.3 step 5): with the visitor's key, the prompt as the one user turn; free, the chart data
 * sent to the Worker, which builds the same prompt (free-reading spec §3). Its words stream into the book as they
 * arrive, drawn at most once a frame. Written to its end, it is kept; a reply that ends before a word goes back to the
 * menu with what went wrong; one that ends early waits on the visitor's Keep it, or Write it again with a key.
 */
async function write(writer: Writer, request: ReadingRequest): Promise<void> {
  const from = made(request);
  if (!from || !profile || forgotten) return;
  asking?.stop.abort();
  const input = inputFor(profile, from, request);
  const prompt = buildPrompt(input);
  const stop = new AbortController();
  ownProblem = null;
  freeProblem = null;
  freeHeld = null;
  freeActive = false;
  ownComeBack = false;
  if (writer.kind === 'own') keyLeads = true;
  writingPage = 0;
  asking = { writer, request, input, prompt, made: from, state: NOT_YET, stop };
  await focusTitle();
  let state = NOT_YET;
  let refusal: FreeRefusal | null = null;
  let frame = 0;
  const show = (): void => {
    frame = 0;
    if (asking?.stop === stop) asking = { ...asking, state };
  };
  const options = { signal: stop.signal, fetch: fetcher };
  const parts =
    writer.kind === 'own'
      ? streamReply(
          adapterFor(writer.asked.preset),
          endpointFor(writer.asked.preset, writer.asked.key),
          writer.asked.model,
          conversation(prompt),
          options,
        )
      : streamFree('reading', { token: writer.token.token, chart: input }, options);
  for await (const part of parts) {
    if (asking?.stop !== stop) return;
    if (part.kind === 'refusal') {
      refusal = part.refusal;
      break;
    }
    state = written(state, part);
    if (!frame) frame = requestAnimationFrame(show);
  }
  cancelAnimationFrame(frame);
  if (asking?.stop !== stop) return;
  asking = { ...asking, state };
  if (writer.kind === 'free') void askFree();
  if (shownText(state.text).trim() === '') {
    // No words came: back to the menu, saying why, unless the visitor's own Stop ended a reading with a key.
    asking = null;
    if (writer.kind === 'free') {
      freeDidntStart(writer.token, refusal, state);
      await focusFreeProblem();
      return;
    }
    if (state.ended !== 'stopped') {
      const nothing =
        state.ended === 'done' ? { kind: 'other' as const, said: null } : { kind: 'unavailable' as const, said: null };
      ownProblem = { preset: writer.asked.preset.id, problem: state.problem ?? nothing };
    }
    ownComeBack = true;
    await toOwnPath();
  } else if (state.ended === 'done') await keepWritten();
  else if (writer.kind === 'free') {
    // A free reading can't be written again, so one that ended early is kept at once, saying why (the final review).
    const where = writingBook?.pages.at(-1)?.title ?? null;
    const why = state.problem
      ? freeProblemWords(state.problem, writer.token.provider)
      : endedHow(state.ended ?? 'dropped', providerName(writer.token.provider), where);
    await keepWritten(`${why} ${KEPT_NOTE}`);
  } else {
    // Ended early with words: focus goes to Keep it, or to Write it again after a problem (comps decision 9).
    await tick();
    const go = document.querySelector<HTMLElement>('#reading-page .own-foot .go');
    go?.focus({ preventScroll: true });
    // The stopped foot takes the writing foot's place on the screen at once, never by a long smooth scroll.
    go?.closest('.own-foot')?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }
}

/**
 * A free reading that wrote no words (free-reading spec §2 step 6): one the Worker refused is held again only when it
 * may be tried again (`failed`); one stopped, dropped or out of reach before its first words stays held, as the Worker
 * holds it, for 10 minutes.
 */
function freeDidntStart(token: FreeToken, refusal: FreeRefusal | null, state: Writing): void {
  if (refusal) {
    // Only an answer that ends the reading's chance lets the token go; one that may pass keeps it (the final review).
    freeHeld = SPENT.has(refusal.kind) ? null : token;
    lastTurned = 'free';
    freeProblem = readingWords(refusal);
    return;
  }
  freeHeld = token;
  lastTurned = 'free';
  if (state.ended === 'stopped') freeProblem = 'Stopped before its first words. It stays held for you for 10 minutes.';
  else freeProblem = readingWords({ kind: state.problem?.kind === 'unreachable' ? 'unreachable' : 'failed' });
}

/** Asks the Worker how free readings stand, and again when the next slot opens, at least hourly (spec §2 step 1). */
let freeTimer: ReturnType<typeof setTimeout> | undefined;
/** The page has closed: a status still on its way when it did sets no timer after it (a deferred minor). */
let gone = false;
async function askFree(): Promise<void> {
  clearTimeout(freeTimer);
  const status = await freeStatus({ fetch: fetcher });
  if (forgotten || gone) return;
  if (!status) {
    // Out of reach while the path shows, it keeps its last status, so a held reading or a code being entered stays, and
    // asks again in a minute; switched off from the start, it never shows and isn't asked again (the final review).
    if (freeNow) freeTimer = setTimeout(() => void askFree(), MINUTE_MS);
    return;
  }
  freeNow = status;
  const wait = status.next ? Date.parse(status.next) - now().getTime() + 1000 : HOUR_MS;
  // At least a minute apart, so a device clock past the next opening never asks every second (the final review).
  freeTimer = setTimeout(() => void askFree(), Math.min(Math.max(wait, MINUTE_MS), HOUR_MS));
}

/** Keeps the reading as it was written, marked stopped early unless it was written to its end (spec §7). */
/** Keep it pressed twice before the first keeps keeps one reading. */
let keeping = false;

async function keepWritten(note: string = KEPT_NOTE): Promise<void> {
  const current = asking;
  if (!current || keeping) return;
  keeping = true;
  try {
    await keepRecord(current, note);
  } finally {
    keeping = false;
  }
}

/** The record a reading written with the key is kept as. */
function writtenRecord(current: Asking): ReadingRecord {
  const { writer } = current;
  const source =
    writer.kind === 'own'
      ? ({ path: 'own-key', provider: writer.asked.preset.id, model: writer.asked.model.id } as const)
      : ({ path: 'free', provider: writer.token.provider, model: writer.token.model } as const);
  const done = current.state.ended === 'done';
  // Written to its end, the reading is kept as written; one ended early drops a tag it was still writing.
  const text = done ? current.state.text : shownText(current.state.text);
  return ownKeyRecord(current.made, current.request, current.prompt, text, source, { stoppedEarly: !done, now: now() });
}

async function keepRecord(current: Asking, note: string = KEPT_NOTE): Promise<void> {
  const record = writtenRecord(current);
  await save(record);
  await rememberFree(record, current);
  asking = null;
  openReading(record.id, note);
  await focusTitle();
}

/**
 * Leaves a reading that ended early for another place in the contents, keeping it first, marked stopped early, so the
 * words paid for are never lost to a click; one still being written waits for Stop.
 */
async function leaveWriting(): Promise<void> {
  const current = asking;
  if (!current || writingLive || keeping) return;
  keeping = true;
  try {
    const record = writtenRecord(current);
    await save(record);
    await rememberFree(record, current);
  } finally {
    keeping = false;
  }
  if (asking === current) asking = null;
}

/**
 * Keeps a free reading's token and the chart data it was written from on this device, for its questions' 7 days: the
 * Worker answers a question only about that chart (spec §2 step 5). A browser that won't keep it loses only them.
 */
async function rememberFree(record: ReadingRecord, current: Asking): Promise<void> {
  const { writer } = current;
  if (writer.kind !== 'free' || forgotten) return;
  const { token, provider, model, expires, questions } = writer.token;
  const entry = { reading: record.id, profile: record.profileId, token, provider, model, expires, questions, used: 0 };
  await changeFreeList((list) => keepFree(list, { ...entry, chart: current.input }, now()));
}

/**
 * Changes the free readings' list as the device keeps it now, so a change another tab made meanwhile stays (a deferred
 * minor); a browser that won't read or keep it loses only their questions.
 */
async function changeFreeList(change: (list: FreeKept[]) => FreeKept[]): Promise<void> {
  if (forgotten) return;
  let stored = freeKept;
  try {
    if (store) stored = keptFrom(await store.setting('freeReadings'), now());
  } catch (error) {
    console.warn('yuhd: the free readings this device keeps could not be read again', error);
  }
  const list = change(stored);
  freeKept = list;
  try {
    await store?.setSetting('freeReadings', list);
  } catch (error) {
    console.warn('yuhd: a free reading’s questions could not be kept for another visit', error);
  }
}

/** Writes it again with the key; a free reading is written once, its slot spent once its words began. */
function writeAgain(): void {
  if (asking?.writer.kind === 'own') void write(asking.writer, asking.request);
}

/**
 * Asks the open reading a follow-up (spec §7): its prompt, the reading and its thread so far, then the question, sent
 * with the reading's own key or the visitor's choice, or for a free reading through the Worker with its token and the
 * chart it was written from (free-reading spec §2 step 5). Written to its end, the answer is kept in the reading's
 * thread; a stopped or failed one is not, and its question waits in the box.
 */
async function ask(question: string): Promise<void> {
  const reading = open;
  const free = openFree && freeLeft(openFree) > 0 ? openFree : null;
  const asking = openAsking;
  const prompt = reading ? promptOf(reading) : null;
  if (!reading || prompt === null || forgotten) return;
  const stop = new AbortController();
  const options = { signal: stop.signal, fetch: fetcher };
  const turns = conversation(prompt, { reading: reading.text, thread: reading.thread, question });
  const parts = free
    ? streamFree(
        'follow-up',
        { token: free.token, chart: free.chart, reading: reading.text, thread: reading.thread, question },
        options,
      )
    : asking
      ? streamReply(adapterFor(asking.preset), endpointFor(asking.preset, asking.key), asking.model, turns, options)
      : null;
  if (!parts) return;
  followStop?.abort();
  followStop = stop;
  const askedAt = now();
  let state = NOT_YET;
  let refusal: FreeRefusal | null = null;
  let frame = 0;
  const at = askedAt.toISOString();
  followAnswer = { question, at, text: '', live: true, problem: null };
  const show = (): void => {
    frame = 0;
    if (followStop === stop) followAnswer = { question, at, text: state.text, live: true, problem: null };
  };
  let counted = false;
  for await (const part of parts) {
    if (followStop !== stop) return;
    if (part.kind === 'refusal') {
      refusal = part.refusal;
      break;
    }
    // The Worker counts a free question once its answer begins, so the page counts it then too (the final review).
    if (free && !counted && part.kind === 'text') {
      counted = true;
      void changeFreeList((list) => askedOnce(list, reading.id));
    }
    state = written(state, part);
    if (!frame) frame = requestAnimationFrame(show);
  }
  cancelAnimationFrame(frame);
  if (followStop !== stop) return;
  followStop = null;
  if (free && refusal?.kind === 'no-more') void changeFreeList((list) => usedUp(list, reading.id));
  if (state.ended === 'done' && state.text.trim() !== '') {
    // Kept on the record as it is now: one deleted meanwhile, here or in another tab, stays deleted, and a question
    // another tab kept stays kept. The answer stays shown until the thread holds it, so nothing moves.
    const current = store && profile ? (await store.readings(profile.id)).find((r) => r.id === reading.id) : undefined;
    if (current) await save(withAnswer(current, question, state.text, askedAt, now()));
    if (followAnswer?.at === at) followAnswer = null;
    return;
  }
  const ended =
    state.ended === 'cut-short' || state.ended === 'refused' || state.ended === 'dropped' ? state.ended : null;
  const problem: Problem | AnswerEnd | null =
    state.ended === 'stopped' && !refusal
      ? null
      : (state.problem ??
        (ended ? { kind: ended, said: null } : { kind: refusal ? 'other' : ('unavailable' as const), said: null }));
  const words = free && problem ? freeAnswerWords(refusal, state.problem, ended, free) : null;
  followAnswer = { question, at, text: '', live: false, problem, words };
}

/** A free question's problem in words: the Worker's refusal, the server or provider's trouble, or an early end. */
function freeAnswerWords(
  refusal: FreeRefusal | null,
  problem: Problem | null,
  ended: AnswerEnd['kind'] | null,
  free: FreeKept,
): string {
  if (refusal) return followUpWords(refusal);
  if (problem) return freeProblemWords(problem, free.provider);
  const provider = { name: providerName(free.provider), keyPage: null };
  if (ended) return answerWords({ kind: ended, said: null }, provider, free.model);
  return freeProblemWords({ kind: 'unavailable', said: null }, free.provider);
}

async function chooseOwn(choice: OwnKeyChoice): Promise<void> {
  ownChoice = choice;
  try {
    await store?.setSetting('ownKey', choice);
  } catch (error) {
    console.warn('yuhd: the provider and model chosen could not be kept for the next visit', error);
  }
}

async function remove(record: ReadingRecord): Promise<void> {
  if (forgotten || !store || !profile) return;
  try {
    await store.removeReading(record.id);
    // A deleted free reading's token and chart, with its birth details, go with it (the final review).
    if (freeKept.some((entry) => entry.reading === record.id)) await changeFreeList((list) => without(list, record.id));
    announce({ type: 'profiles-changed' });
    readings = withHeld(await store.readings(profile.id));
  } catch (error) {
    console.error('yuhd: a reading could not be deleted', error);
    trouble = "This browser didn't let the page delete it. Try again.";
    return;
  }
  startView(readings);
  await focusTitle();
}

/**
 * A free reading that couldn't start comes back where it was asked: its problem and Write it again in view at once,
 * the focus on Write it again, never a scroll from the menu's top (the motion review).
 */
async function focusFreeProblem(): Promise<void> {
  await tick();
  const free = document.querySelector<HTMLElement>('#reading-page .path.free');
  if (!free) return focusTitle();
  free.scrollIntoView({ block: 'center', behavior: 'instant' });
  const again = free.querySelector<HTMLElement>('.free-actions button:not(:disabled)');
  (again ?? document.querySelector<HTMLElement>('#reading-page h1'))?.focus({ preventScroll: true });
}

/**
 * A reading with the visitor's key that wrote no words comes back at its section, centered, as a free one does; the
 * section takes focus itself once its models are listed again (`comeBack`), so focus lands on a button that stays.
 */
async function toOwnPath(): Promise<void> {
  await tick();
  const own = document.querySelector<HTMLElement>('#reading-page .path.own');
  if (!own) return focusTitle();
  own.scrollIntoView({ block: 'center', behavior: 'instant' });
}

/** After a change of view the visitor asked for, focus goes to its title, so a keyboard or a reader follows it. */
async function focusTitle(): Promise<void> {
  await tick();
  // A new view is drawn at once from its top, never smooth-scrolled to from where the last one was (the motion review).
  scrollTo({ top: 0, behavior: 'instant' });
  document.querySelector<HTMLElement>('#reading-page h1')?.focus({ preventScroll: true });
}

async function copyOpen(): Promise<boolean> {
  if (!open) return false;
  try {
    await copyText(open.text);
    return true;
  } catch {
    return false;
  }
}

/** What another tab can change that this page reads from: the profile's name, birth and conventions. */
const sameProfile = (a: Profile, b: Profile): boolean =>
  a.label === b.label &&
  JSON.stringify(a.details) === JSON.stringify(b.details) &&
  JSON.stringify(a.conventions) === JSON.stringify(b.conventions);

/**
 * Another tab kept or deleted a reading, or changed or deleted a profile. A deleted profile leaves nothing here to read
 * or keep; a changed one is opened again, so a new prompt is made from its birth as it is now.
 */
async function refresh(): Promise<void> {
  if (!store || !profile) return;
  const current = profile;
  try {
    const stored = await store.get(current.id);
    if (!stored) {
      // Its profile gone, a reading being written is for no one: its reply is called off, and any answer with it.
      asking?.stop.abort();
      asking = null;
      leaveReading();
      profile = null;
      readings = [];
      openId = null;
      status = 'missing';
      return;
    }
    if (!sameProfile(stored, current)) {
      await load();
      return;
    }
    const list = withHeld(await store.readings(current.id));
    readings = list;
    if (openId && !list.some((r) => r.id === openId && r.state === 'kept')) startView(list);
  } catch (error) {
    console.error('yuhd: the profiles on this device could not be read again', error);
    trouble = "This browser didn't let the page read your profiles again. Reload the page to see the latest.";
  }
}

$effect(() => {
  const at = page;
  if (!visited.has(at)) visited = new Set([...visited, at]);
});

/**
 * A link that changes only the fragment: one naming another profile, or any profile when none is open, loads the
 * page afresh, so nothing of this profile's charts, readings or waiting prompts is carried over; one naming none (the
 * skip link's) leaves the page as it is and puts the open profile back in the address, so a reload or a shared link
 * still opens it.
 */
function reopen(): void {
  if (forgotten) return;
  const target = chartTarget(hash());
  if (target.kind === 'profile' && target.id !== profile?.id) reload();
  else if (target.kind !== 'profile' && profile) replaceHash(`#${profile.id}`);
}

onMount(() => {
  meanings();
  addEventListener('hashchange', reopen);
  const stop = onProfilesChange((change) => {
    if (forgotten) return;
    if (change.type === 'profiles-changed') {
      void refresh();
      return;
    }
    // Forgetting everything is a promise: this tab goes home, and never writes a reading it held back.
    forgotten = true;
    asking?.stop.abort();
    followStop?.abort();
    navigate('/#forgotten');
  });
  void load();
  void askFree();
  return () => {
    removeEventListener('hashchange', reopen);
    gone = true;
    clearTimeout(freeTimer);
    stop();
  };
});
</script>

{#snippet figure(at: number)}
  {@const shown = frontis[at]}
  {#if shown?.kind === 'earth' && !earthOut}
    <!-- The globe opens as itself; until it is worked out its place is kept, so the words never jump. -->
    {#if pageEarth && earthKit}
      {@const { BirthEarth } = earthKit.parts}
      <div class="earth-figure">
        <BirthEarth bind:this={earthFigure} bind:selected={earthBody} earth={pageEarth} every={earthEvery} {still} />
      </div>
    {:else}
      <div class="earth-figure earth-room"></div>
    {/if}
  {:else if shown && envelope}
    <!-- Each page's figure gathers from stardust as the page comes in (the comps' decision 6). -->
    <Gather {still} seed={at + 1} duration={FIGURE_GATHER_MS}>{@render drawn(shown, at)}</Gather>
  {/if}
{/snippet}

{#snippet drawn(shown: Frontis, at: number)}
  {#if envelope}
    {#if shown.kind === 'charts'}
      <FrontisCharts {envelope} light={chartLight(foundOn(at), envelope)} key={shown.key} />
    {:else if shown.kind === 'channels'}
      <FrontisChannels {envelope} />
    {:else if shown.kind === 'chapter' && open}
      <FrontisChapter {envelope} asOfUtc={open.asOfUtc} />
    {:else if shown.kind === 'year' && year}
      <FrontisYear events={year.events} asOfUtc={year.asOfUtc} cited={new Set(foundOn(at))} />
    {:else if shown.kind === 'earth'}
      <FrontisCharts {envelope} light={chartLight(foundOn(at), envelope)} key={false} />
    {:else if shown.kind === 'question'}
      <FrontisQuestion text={shown.text} />
    {:else if shown.kind === 'then'}
      <FrontisThen birth={positions} day={daySky?.utc === open?.asOfUtc ? (daySky?.positions ?? null) : null} {lit} />
    {/if}
  {/if}
{/snippet}

{#snippet lines(at: number)}
  {#if frontis[at]?.kind === 'earth' && pageEarth && earthKit}
    {@const { StrongLines } = earthKit.parts}
    <section class="earth-lines" aria-label="The seven lines">
      <h3>The seven lines</h3>
      <StrongLines
        belonging={pageEarth.belonging}
        selected={earthBody}
        bind:every={earthEvery}
        onchoose={(body) => earthFigure?.choose(body)}
      />
      {#if pageEarth.belonging.lived}
        {@const { LivedList } = earthKit.parts}
        <h3 class="lived-head">Where you’ve lived</h3>
        <LivedList
          belonging={pageEarth.belonging}
          onchoose={(body) => void earthFigure?.light(body, { bring: true })}
        />
      {/if}
    </section>
  {/if}
{/snippet}

{#snippet belong()}
  {#if menuEarthOut}
    <p class="earth-out" role="alert">
      The lines of your birth sky couldn’t be drawn. A prompt can still ask the question, and its reading will say what
      it leaves out.
      <button type="button" onclick={() => void drawMenuEarth(menuPlaces)}>Try again</button>
    </p>
  {:else if earthKit}
    {@const { cities, parts } = earthKit}
    <parts.EarthMenu
      places={menuPlaces}
      onplaces={(places) => (menuPlaces = places)}
      search={async (query): Promise<City[]> => cities.search(query)}
      earth={menuEarth?.chart === envelope ? menuEarth.earth : null}
      years={{ first: Number(profile?.details.date.slice(0, 4)), last: Number(today.slice(0, 4)) }}
      {still}
    />
  {:else}
    <p class="earth-out" role="status">Drawing the lines of your birth sky…</p>
  {/if}
{/snippet}

{#snippet questions()}
  {#if open}
    <FollowUps
      thread={open.thread}
      ids={openIds ?? new Set()}
      facts={openFacts}
      {place}
      {href}
      asking={openFreeAsking ?? openAsking}
      answer={followAnswer}
      waiting={openWaits}
      onask={(question) => void ask(question)}
      onstop={() => followStop?.abort()}
      {timeZone}
      {still}
      bind:draft={followDraft}
      unchecked={open.ids === null}
      closed={openClosed}
      onplace={child ? undefined : () => void askWhere()}
    />
  {/if}
{/snippet}

{#snippet back()}
  {#if open}
    <BackMatter
      chapter={envelope ? chapterLine(envelope, open.asOfUtc, now().toISOString(), timeZone) : null}
      colophon={colophonLine(open, open.ids ? countCitations(checkCitations(open.text, new Set(open.ids))) : null)}
      prompt={open.prompt}
      onprint={printPage}
      copyText={copyOpen}
      ondelete={() => remove(open)}
    />
  {/if}
{/snippet}

{#snippet ownPath(request: () => ReadingRequest)}
  <OwnKey
    ring={keys}
    choice={ownChoice}
    list={(preset, key, signal) => listModels(preset, key, { fetch: fetcher, signal })}
    ready={canAsk}
    leading={keyLeads}
    problem={ownProblem}
    quiet={pasted || freeLeads}
    onready={(ready) => {
      ownReady = ready;
      if (ready) lastTurned = 'own';
    }}
    onwrite={(asked) => void write({ kind: 'own', asked }, request())}
    onconnect={(remember) => void connect(remember, request())}
    comeBack={ownComeBack}
    oncameback={() => (ownComeBack = false)}
    onchoose={(choice) => void chooseOwn(choice)}
  />
{/snippet}

{#snippet freePath(request: () => ReadingRequest)}
  {#if freeNow}
    <FreePath
      status={freeNow}
      ready={canAsk}
      quiet={pasted || ownLeads}
      held={freeHeld}
      problem={freeProblem}
      askCode={(email, answer, replaces) => askCode(email, answer, { fetch: fetcher, ...(replaces ? { replaces } : {}) })}
      verifyCode={(email, code) => verifyCode(email, code, { fetch: fetcher })}
      {check}
      onactive={(active) => {
        freeActive = active;
        if (active) lastTurned = 'free';
      }}
      onverified={(token) => void write({ kind: 'free', token }, request())}
      onwrite={() => {
        if (freeHeld) void write({ kind: 'free', token: freeHeld }, request());
      }}
      {now}
      {timeZone}
    />
  {/if}
{/snippet}

{#snippet writingFoot()}
  {#if asking}
    {@const state = asking.state}
    {#if writingLive}
      <div class="own-foot live">
        <span class="tally"
          >{#each tallyParts(writingTally(state.text, writingIds)) as part, i (i)}{#if i > 0}{' · '}{/if}{#if part.tone === 'marks'}<b
              >{part.text}</b
            >{:else if part.tone === 'miss'}<em>{part.text}</em>{:else}{part.text}{/if}{/each}</span
        >
        <button type="button" class="stop" onclick={() => asking?.stop.abort()}><i aria-hidden="true"></i>Stop</button>
      </div>
    {:else if state.problem}
      {@const writer = asking.writer}
      <div class="own-foot">
        <div class="foot-problem" role="alert">
          {#if writer.kind === 'own'}
            <p>{problemWords(state.problem, writer.asked.preset, writer.asked.model.id)}</p>
            <p class="then">What it wrote before it stopped is here: keep it, or write it again.</p>
          {:else}
            <p>{freeProblemWords(state.problem, writer.token.provider)}</p>
            <p class="then">What it wrote before it stopped is here to keep: a free reading is written once.</p>
          {/if}
        </div>
        <div class="ended-actions">
          {#if writer.kind === 'own'}
            <button type="button" class="go" onclick={writeAgain}>
              Write it again
              <svg width="20" height="14" viewBox="0 0 20 14" aria-hidden="true">
                <path d="M1 7h16M12 2l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8"></path>
              </svg>
            </button>
          {/if}
          <button type="button" class={writer.kind === 'own' ? 'quiet' : 'go'} onclick={() => void keepWritten()}>Keep what came</button>
        </div>
      </div>
    {:else if state.ended && state.ended !== 'done'}
      <div class="own-foot">
        <p class="ended" role="status">
          {endedLine(
            state.ended,
            writerProvider(asking.writer),
            writingBook?.pages.at(-1)?.title ?? null,
            asking.writer.kind === 'own',
          )}
        </p>
        <div class="ended-actions">
          <button type="button" class="go" onclick={() => void keepWritten()}>
            Keep it
            <svg width="20" height="14" viewBox="0 0 20 14" aria-hidden="true">
              <path d="M1 7h16M12 2l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8"></path>
            </svg>
          </button>
          {#if asking.writer.kind === 'own'}
            <button type="button" class="quiet" onclick={writeAgain}>Write it again</button>
          {/if}
        </div>
      </div>
    {/if}
  {/if}
{/snippet}

<svelte:window bind:innerWidth={view} />

<a class="skip" href="#reading-page">Skip to the page</a>
<div class="reading-screen">
  <ReadingBand {band} {still} />
  {#if open}<ReadingThreads homes={band?.homes ?? null} redraw={page} />{/if}
  <header class="head">
    <a class="brand" href="/" aria-label="yuhd, home">
      <svg viewBox={MARK_VIEW_BOX} fill="none" aria-hidden="true">
        <g stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
          <path d={MARK_PATHS.loop}></path>
          <path d={MARK_PATHS.meridian}></path>
        </g>
        <circle cx={MARK_SUN.cx} cy={MARK_SUN.cy} r="6.5" fill="var(--ember)"></circle>
      </svg>yuhd
    </a>
    <p class="running">
      {name}{name ? ' · ' : ''}{asking && writingBook
        ? (writingBook.title ?? 'Your reading')
        : open
          ? (openBook?.title ?? 'Your reading')
          : 'a new reading'}
    </p>
    <nav aria-label="Site">
      {#if profile}<a class="quiet" href={`/chart#${profile.id}`}>Your chart</a>{/if}
      <a class="quiet" href="/profiles">Your profiles</a>
    </nav>
  </header>

  {#if status === 'loading'}
    <p class="working" role="status">Opening your readings…</p>
  {:else if status === 'unreadable' || status === 'missing'}
    <main class="missing" id="reading-page">
      <h1>{status === 'missing' ? "There's no profile here to read." : "This browser didn't let the page read your profiles."}</h1>
      <p>
        {#if status === 'missing'}
          Enter your birth details on <a class="quiet" href="/">the home page</a>, or open one from
          <a class="quiet" href="/profiles">your profiles</a>.
        {:else}
          Try again in a regular window, or allow this site to keep data.
        {/if}
      </p>
    </main>
  {:else}
    <div class="book">
      <Contents
        pages={asking && writingBook
          ? writingBook.pages.map((p, i) => p.title ?? (i === 0 ? 'Opening' : `Page ${i + 1}`))
          : openBook
            ? [...pageTitles(openBook.pages), QUESTIONS_TITLE]
            : []}
        coming={asking && writingBook
          ? [...comingPages(asking.request, writingBook.pages.map((p) => p.title)), LAST_PAGE]
          : []}
        current={asking ? writingPage : page}
        {visited}
        earlier={earlierLines(
          kept.filter((r) => r.id !== open?.id),
          timeZone,
        )}
        onMenu={!open && !asking}
        writing={writingLive}
        onturn={(to) => {
          if (asking) writingPage = to;
          else void book?.turn(to);
        }}
        onopen={async (id) => {
          await leaveWriting();
          openReading(id);
          await focusTitle();
        }}
        onnew={async () => {
          await leaveWriting();
          leaveReading();
          openId = null;
          await focusTitle();
        }}
      />
      <main class="page" id="reading-page" tabindex="-1">
        {#if status === 'failed'}
          <EngineFailure title="Your charts couldn't be worked out." message={failure} keeps={store?.persistent ?? true} onretry={retry} />
        {/if}
        {#if trouble}<p class="trouble" role="alert">{trouble}</p>{/if}
        {#if asking && writingBook}
          <WritingBook
            title={writingBook.title ?? 'Your reading'}
            sub={writingLine(asking)}
            pages={writingBook.pages}
            writing={writingLive}
            foot={writingFoot}
            bind:page={writingPage}
            facts={writingFacts}
            {place}
            {href}
            {still}
          />
        {:else if open && openBook}
          {#key open.id}
            <div class="gutter"><ReadingBraid redraw={page} phone={view < PHONE_MAX_WIDTH} /></div>
            <ReadingBook
              bind:this={book}
              bind:page
              title={openBook.title ?? 'Your reading'}
              sub={subFor(open)}
              notice={open.ids === null ? (unchecked.has(open.id) || status === 'failed' ? CANT_CHECK : CHECKING) : notice}
              pages={openBook.pages}
              last={back}
              after={{ title: QUESTIONS_TITLE, render: questions }}
              {figure}
              below={lines}
              globe={frontis[page]?.kind === 'earth' && pageEarth ? showOnGlobe : undefined}
              facts={openFacts}
              {place}
              {href}
              unchecked={open.ids === null}
              {still}
            />
          {/key}
        {:else}
          <Menu
            {child}
            {age}
            rough={profile ? !profile.input.time.known : false}
            returning={kept.length > 0}
            ready={canAsk}
            quiet={pasted || ownReady || freeActive || freeHeld !== null}
            oncopy={copy}
            ondownload={downloadPrompt}
            facts={chartFacts}
            bind:ticks={menuTicks}
            bind:voice={menuVoice}
            bind:question={menuQuestion}
            places={menuPlaces}
            {belong}
            path={ownPath}
            pathLeads={keyLeads}
            free={freePath}
          />
          <PasteBack
            {waiting}
            check={checkFor}
            {place}
            {href}
            onkeep={keep}
            onchecked={(waits, bodies) => {
              pasted = waits;
              pastedBodies = bodies;
            }}
            homes={band?.homes ?? null}
            {still}
          />
        {/if}
      </main>
      <!-- No constellation until the birth sky is placed: its caption would count stars it can't draw. -->
      {#if positions && (!openBook || constellation.all > 0)}
        <div class="aside">
          <ReadingConstellation {constellation} />
          <p class="caption">{starsLine}</p>
        </div>
      {/if}
    </div>
  {/if}
</div>

{#if open && openBook && profile}
  <Keepsake
    constellation={constellationOf(openBook.pages, openBook.pages.length, positions, { ink: true })}
    unchecked={open.ids === null}
    title={openBook.title ?? 'Your reading'}
    cover={`A reading of ${name}'s birth moment, ${birthDate(profile.details.date)} in ${profile.details.place.label}`}
    kept={`Kept ${keptOn(open)}${open.stoppedEarly ? ' · stopped early' : ''}`}
    pages={[...openBook.pages, ...(openThread ? [openThread] : [])]}
    facts={openFacts}
    colophon={colophonLine(open, open.ids ? countCitations(checkCitations(open.text, new Set(open.ids))) : null)}
  />
{:else}
  <p class="print-note">To print a reading as a keepsake, open it here, then print it.</p>
{/if}

<style>
  .earth-figure {
    margin-bottom: 34px;
  }

  /* As tall as the globe and its words will be. */
  .earth-room {
    min-height: min(520px, 73vw);
  }

  .earth-lines {
    margin-top: 48px;
  }

  .earth-lines h3 {
    margin: 0;
    font: 600 15px/1.3 var(--face-caps);
    letter-spacing: 0.16em;
    text-transform: lowercase;
    color: var(--ink-2);
  }

  .earth-lines .lived-head {
    margin-top: 34px;
  }

  .earth-out {
    max-width: 58ch;
    margin: 0;
    font-size: 17px;
    font-style: italic;
    line-height: 1.5;
    color: var(--ink-2);
  }

  .earth-out button {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    color: var(--ink);
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.22em;
    cursor: pointer;
  }

  .skip {
    position: absolute;
    left: -9999px;
  }

  /* With no reading open there is no keepsake, so a print says how to make one rather than printing a blank page. */
  .print-note {
    display: none;
  }

  @media print {
    .print-note {
      display: block;
      margin: 40px 0;
      font: 380 12pt/1.5 var(--face);
      color: #1b1b1f;
    }
  }

  .skip:focus {
    top: 24px;
    left: var(--gutter);
    z-index: 9;
    color: var(--ink);
  }

  .head {
    position: relative;
    z-index: 3;
    display: flex;
    gap: 24px;
    align-items: baseline;
    padding: 86px var(--gutter) 0;
  }

  .brand {
    display: inline-flex;
    gap: 8px;
    align-items: center;
    font-size: 24px;
    color: var(--ink);
    text-decoration: none;
  }

  .brand svg {
    width: 24px;
    height: 28px;
  }

  .running {
    flex: 1;
    margin: 0;
    font-size: 16px;
    font-style: italic;
    text-align: center;
    color: var(--ink-3);
  }

  nav {
    display: flex;
    gap: 26px;
    font-size: 17px;
    color: var(--ink-2);
  }

  .quiet {
    color: inherit;
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.22em;
  }

  .quiet:hover {
    text-decoration-color: var(--arc);
  }

  .working,
  .missing {
    padding: 96px var(--gutter);
  }

  .working {
    font-style: italic;
    color: var(--ink-3);
  }

  .missing h1 {
    margin: 0 0 16px;
    font-size: clamp(32px, 3.4vw, 48px);
    font-weight: 300;
  }

  .missing p {
    max-width: 56ch;
    color: var(--ink-2);
  }

  .book {
    display: grid;
    grid-template-columns: 220px minmax(0, 660px);
    column-gap: 92px;
    justify-content: center;
    padding: 64px var(--gutter) 96px;
  }

  .page {
    position: relative;
    min-width: 0;
    outline: none;
  }

  /* The constellation sits under the page, and beside it where the screen has room (the comps' decision 5). */
  .aside {
    grid-column: 2;
    max-width: 280px;
    margin-top: 32px;
  }

  .caption {
    margin: 8px 0 0;
    font-size: 15px;
    font-style: italic;
    color: var(--ink-3);
    text-align: center;
  }

  @media (min-width: 1400px) {
    .book {
      grid-template-columns: 220px minmax(0, 660px) 220px;
    }

    .aside {
      grid-row: 1;
      grid-column: 3;
      max-width: none;
      margin-top: 0;
      padding-top: 12px;
    }
  }

  /* The braid runs in the gap between the contents and the page (the comps' decision 4). */
  .gutter {
    position: absolute;
    top: 0;
    bottom: 0;
    left: -78px;
    width: 64px;
  }

  .trouble {
    margin: 0 0 24px;
    font-style: italic;
    color: var(--error);
  }

  @media (max-width: 859.98px) {
    .running {
      display: none;
    }

    .head {
      justify-content: space-between;
    }

    nav {
      gap: 18px;
      font-size: 16px;
    }

    .book {
      display: block;
      padding: 28px var(--gutter) 72px 34px;
    }

    .aside {
      max-width: 240px;
      margin: 40px auto 0;
    }

    /* On a phone the braid is one narrow strand at the page's left edge. */
    .gutter {
      left: -28px;
      width: 22px;
    }
  }

  /* The writing book's foot (own-key comps decisions 8-10): the tally and Stop, or how it ended and what to do. */
  .own-foot {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 24px;
    align-items: center;
    justify-content: space-between;
    margin-top: 40px;
    padding: 16px 0 0;
    border-top: 1px solid rgb(241 234 217 / 0.1);
  }

  .tally {
    font: 520 14px var(--face-caps);
    letter-spacing: 0.12em;
    text-transform: lowercase;
    color: var(--ink-2);
  }

  /* The marks lit, and what missed in the error tone, as the comps draw the tally (decision 8). */
  .tally b {
    font-weight: 600;
    color: var(--arc);
  }

  .tally em {
    font-style: normal;
    color: var(--error);
  }

  .stop {
    display: inline-flex;
    gap: 10px;
    align-items: center;
    padding: 8px 0;
    border: 0;
    background: none;
    font: inherit;
    font-size: 18px;
    color: var(--ink);
    cursor: pointer;
  }

  .stop i {
    width: 10px;
    height: 10px;
    border: 1px solid currentcolor;
    border-radius: 2px;
  }

  .stop:hover i {
    background: currentcolor;
  }

  .ended,
  .foot-problem {
    max-width: 46ch;
    margin: 0;
    font-size: 17px;
    line-height: 1.5;
  }

  .ended {
    font-style: italic;
    color: var(--ink-2);
  }

  .foot-problem {
    color: var(--error);
  }

  .foot-problem p {
    margin: 0;
  }

  .foot-problem .then {
    margin-top: 6px;
    font-size: 16px;
    color: var(--ink-2);
  }

  .ended-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 14px 26px;
    align-items: center;
  }

  .ended-actions .quiet {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    font-size: 19px;
    color: inherit;
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-underline-offset: 0.22em;
    cursor: pointer;
  }

  /* On a phone the foot stays at the screen's bottom while it writes, solid behind its words. */
  @media (max-width: 859px) {
    .own-foot.live {
      position: sticky;
      bottom: 0;
      flex-wrap: nowrap;
      gap: 16px;
      margin-inline: calc(var(--gutter) * -1);
      padding: 30px var(--gutter) calc(12px + env(safe-area-inset-bottom));
      border-top: 0;
      background: linear-gradient(180deg, rgb(5 5 7 / 0) 0, var(--ground) 22px);
    }

    .own-foot.live .tally {
      font-size: 12px;
      letter-spacing: 0.1em;
    }
  }
</style>
