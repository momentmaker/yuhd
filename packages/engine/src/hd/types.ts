import type { CENTERS, HD_AUTHORITIES, HD_BODIES, HD_DEFINITIONS, HD_TYPES } from '../ids/vocab.ts';

export type Center = (typeof CENTERS)[number];
export type HdBody = (typeof HD_BODIES)[number];
export type HdType = (typeof HD_TYPES)[number];
export type HdAuthority = (typeof HD_AUTHORITIES)[number];
export type HdDefinition = (typeof HD_DEFINITIONS)[number];

export type HdSide = 'personality' | 'design';
export type CrossAngle = 'rax' | 'lax' | 'jx';
export type Channel = readonly [number, number];

export type Activation = { side: HdSide; body: HdBody; lon: number; gate: number; line: number };
export type ActivationSlot = {
  side: HdSide;
  body: HdBody;
  lon: number | null;
  gate: number | null;
  line: number | null;
};

export type HumanDesignChart = {
  designUtc: string | null;
  activations: ActivationSlot[];
  type: HdType | null;
  authority: HdAuthority | null;
  profile: { personality: number; design: number } | null;
  definition: HdDefinition | null;
  centers: { center: Center; state: 'defined' | 'open' | null }[];
  channels: [number, number][] | null;
  cross: { angle: CrossAngle; gates: [number, number, number, number]; name: string } | null;
};
