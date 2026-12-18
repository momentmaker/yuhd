// The same stars, drawn by two other traditions. Approximate J2000 positions, for drawing only.

export interface LoreStar {
  /** What the tradition calls it. */
  name: string;
  /** The star it is marked by. */
  star: string;
  raHours: number;
  decDeg: number;
}

/** The yogatara, or junction star, of each of the 27 nakshatras. */
export const NAKSHATRA_STARS: readonly LoreStar[] = [
  { name: 'Ashwini', star: 'β Arietis', raHours: 1.911, decDeg: 20.81 },
  { name: 'Bharani', star: '35 Arietis', raHours: 2.725, decDeg: 27.71 },
  { name: 'Krittika', star: 'Alcyone', raHours: 3.791, decDeg: 24.1 },
  { name: 'Rohini', star: 'Aldebaran', raHours: 4.599, decDeg: 16.51 },
  { name: 'Mrigashira', star: 'λ Orionis', raHours: 5.585, decDeg: 9.93 },
  { name: 'Ardra', star: 'Betelgeuse', raHours: 5.919, decDeg: 7.41 },
  { name: 'Punarvasu', star: 'Pollux', raHours: 7.755, decDeg: 28.03 },
  { name: 'Pushya', star: 'δ Cancri', raHours: 8.745, decDeg: 18.15 },
  { name: 'Ashlesha', star: 'ε Hydrae', raHours: 8.78, decDeg: 6.42 },
  { name: 'Magha', star: 'Regulus', raHours: 10.139, decDeg: 11.97 },
  { name: 'Purva Phalguni', star: 'δ Leonis', raHours: 11.235, decDeg: 20.52 },
  { name: 'Uttara Phalguni', star: 'Denebola', raHours: 11.818, decDeg: 14.57 },
  { name: 'Hasta', star: 'δ Corvi', raHours: 12.498, decDeg: -16.52 },
  { name: 'Chitra', star: 'Spica', raHours: 13.42, decDeg: -11.16 },
  { name: 'Swati', star: 'Arcturus', raHours: 14.261, decDeg: 19.18 },
  { name: 'Vishakha', star: 'α Librae', raHours: 14.848, decDeg: -16.04 },
  { name: 'Anuradha', star: 'δ Scorpii', raHours: 16.006, decDeg: -22.62 },
  { name: 'Jyeshtha', star: 'Antares', raHours: 16.49, decDeg: -26.43 },
  { name: 'Mula', star: 'λ Scorpii', raHours: 17.56, decDeg: -37.1 },
  { name: 'Purva Ashadha', star: 'δ Sagittarii', raHours: 18.35, decDeg: -29.83 },
  { name: 'Uttara Ashadha', star: 'σ Sagittarii', raHours: 18.921, decDeg: -26.3 },
  { name: 'Shravana', star: 'Altair', raHours: 19.846, decDeg: 8.87 },
  { name: 'Dhanishta', star: 'β Delphini', raHours: 20.625, decDeg: 14.6 },
  { name: 'Shatabhisha', star: 'λ Aquarii', raHours: 22.877, decDeg: -7.58 },
  { name: 'Purva Bhadrapada', star: 'Markab', raHours: 23.079, decDeg: 15.21 },
  { name: 'Uttara Bhadrapada', star: 'Algenib', raHours: 0.221, decDeg: 15.18 },
  { name: 'Revati', star: 'ζ Piscium', raHours: 1.229, decDeg: 7.58 },
];

/** The determinative star of each of China's 28 lunar mansions (xiu). */
export const MANSION_STARS: readonly LoreStar[] = [
  { name: '角', star: 'Spica', raHours: 13.42, decDeg: -11.16 },
  { name: '亢', star: 'κ Virginis', raHours: 14.215, decDeg: -10.27 },
  { name: '氐', star: 'α Librae', raHours: 14.848, decDeg: -16.04 },
  { name: '房', star: 'π Scorpii', raHours: 15.981, decDeg: -26.11 },
  { name: '心', star: 'σ Scorpii', raHours: 16.353, decDeg: -25.59 },
  { name: '尾', star: 'μ Scorpii', raHours: 16.864, decDeg: -38.05 },
  { name: '箕', star: 'γ Sagittarii', raHours: 18.097, decDeg: -30.42 },
  { name: '斗', star: 'φ Sagittarii', raHours: 18.761, decDeg: -26.99 },
  { name: '牛', star: 'β Capricorni', raHours: 20.35, decDeg: -14.78 },
  { name: '女', star: 'ε Aquarii', raHours: 20.795, decDeg: -9.5 },
  { name: '虛', star: 'β Aquarii', raHours: 21.526, decDeg: -5.57 },
  { name: '危', star: 'α Aquarii', raHours: 22.096, decDeg: -0.32 },
  { name: '室', star: 'Markab', raHours: 23.079, decDeg: 15.21 },
  { name: '壁', star: 'Algenib', raHours: 0.221, decDeg: 15.18 },
  { name: '奎', star: 'ζ Andromedae', raHours: 0.788, decDeg: 24.27 },
  { name: '婁', star: 'β Arietis', raHours: 1.911, decDeg: 20.81 },
  { name: '胃', star: '35 Arietis', raHours: 2.725, decDeg: 27.71 },
  { name: '昴', star: 'Electra', raHours: 3.748, decDeg: 24.11 },
  { name: '畢', star: 'ε Tauri', raHours: 4.477, decDeg: 19.18 },
  { name: '觜', star: 'λ Orionis', raHours: 5.585, decDeg: 9.93 },
  { name: '參', star: 'δ Orionis', raHours: 5.533, decDeg: -0.3 },
  { name: '井', star: 'μ Geminorum', raHours: 6.383, decDeg: 22.51 },
  { name: '鬼', star: 'θ Cancri', raHours: 8.527, decDeg: 18.09 },
  { name: '柳', star: 'δ Hydrae', raHours: 8.628, decDeg: 5.7 },
  { name: '星', star: 'Alphard', raHours: 9.46, decDeg: -8.66 },
  { name: '張', star: 'υ¹ Hydrae', raHours: 9.858, decDeg: -14.85 },
  { name: '翼', star: 'α Crateris', raHours: 10.997, decDeg: -18.3 },
  { name: '軫', star: 'γ Corvi', raHours: 12.263, decDeg: -17.54 },
];
