declare module 'lunar-javascript' {
  type EightChar = {
    setSect(sect: number): void;
    getYear(): string;
    getMonth(): string;
    getDay(): string;
    getTime(): string;
  };
  type Lunar = { getEightChar(): EightChar };
  const lunar: {
    Solar: {
      fromYmdHms(y: number, m: number, d: number, h: number, mi: number, s: number): { getLunar(): Lunar };
    };
  };
  export default lunar;
}
