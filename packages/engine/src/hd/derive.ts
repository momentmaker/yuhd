import { HD_DEFINITIONS } from '../ids/vocab.ts';
import type { Center, Channel, HdAuthority, HdDefinition, HdType } from './types.ts';
import { CHANNELS, channelCenters, countComponents, motorReachesThroat } from './vendor/mechanics.ts';

export type Derivation = {
  definedCenters: ReadonlySet<Center>;
  channels: [number, number][];
  type: HdType;
  authority: HdAuthority;
  definition: HdDefinition;
};

const G_TO_THROAT: readonly Channel[] = [
  [1, 8],
  [7, 31],
  [10, 20],
  [13, 33],
];

function hasChannel(channels: readonly Channel[], [a, b]: Channel): boolean {
  return channels.some(([x, y]) => x === a && y === b);
}

export function activeChannels(gates: ReadonlySet<number>): [number, number][] {
  return CHANNELS.filter(([a, b]) => gates.has(a) && gates.has(b)).map(([a, b]): [number, number] => [a, b]);
}

export function heartReachesThroat(channels: readonly Channel[]): boolean {
  if (hasChannel(channels, [21, 45])) return true;
  return hasChannel(channels, [25, 51]) && G_TO_THROAT.some((channel) => hasChannel(channels, channel));
}

export function authorityOf(defined: ReadonlySet<Center>, channels: readonly Channel[]): HdAuthority {
  if (defined.has('solar-plexus')) return 'emotional';
  if (defined.has('sacral')) return 'sacral';
  if (defined.has('spleen')) return 'splenic';
  if (defined.has('heart')) return heartReachesThroat(channels) ? 'ego-manifested' : 'ego-projected';
  if (defined.has('g')) return 'self-projected';
  if (defined.size === 0) return 'lunar';
  return 'mental';
}

function typeOf(defined: ReadonlySet<Center>, channels: readonly Channel[]): HdType {
  if (defined.size === 0) return 'reflector';
  const motorThroat = motorReachesThroat(channels);
  if (defined.has('sacral')) return motorThroat ? 'manifesting-generator' : 'generator';
  return motorThroat ? 'manifestor' : 'projector';
}

export function deriveFromGates(gates: ReadonlySet<number>): Derivation {
  const channels = activeChannels(gates);
  const definedCenters = new Set(channels.flatMap((channel) => channelCenters(channel)));
  const components = countComponents(definedCenters, channels);
  return {
    definedCenters,
    channels,
    type: typeOf(definedCenters, channels),
    authority: authorityOf(definedCenters, channels),
    definition: HD_DEFINITIONS[Math.min(components, 4)] as HdDefinition,
  };
}
