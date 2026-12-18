export type PlacesMeta = {
  source: string;
  license: string;
  files: { file: string; sha256: string; retrieved: string }[];
  /** The tzdata version the local-mean-time ends came from. */
  tz: string;
};

/** Coordinates are stored as degrees x COORDINATE_SCALE, rounded (0.001° is about 110 m, 0.12 s of local mean time). */
export const COORDINATE_SCALE = 1000;

export type PlacesFile = {
  meta: PlacesMeta;
  /** [name, ISO code] */
  countries: [string, string][];
  /** [name, GeoNames admin1 code] */
  regions: [string, string][];
  zones: { id: string; lmtUntil: number | null }[];
  /** One entry per place in every column, sorted by population, largest first (the index is the rank). */
  columns: {
    name: string[];
    /** Index into regions, -1 for none. */
    region: number[];
    country: number[];
    lat: number[];
    lon: number[];
    zone: number[];
    /** Folded Latin alternate names joined by "|", "" for none. */
    alternates: string[];
  };
};
