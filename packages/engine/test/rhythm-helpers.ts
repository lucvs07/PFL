import type { PlayOutcome } from '../src/model';
import type { PlayReport } from '../src/rhythm';

export const outcome = (o: Partial<PlayOutcome> = {}): PlayOutcome => ({
  kind: 'GAIN', yards: 4, bigPlay: false, read: 'NEUTRAL', offActors: [], defActors: [],
  offTypeMult: 1, defTypeMult: 1, readFactor: 1, statFactor: 1, varianceFactor: 1, ...o,
});
export const report = (o: Partial<PlayReport> = {}): PlayReport => ({
  offense: 'A', category: 'RUN_INSIDE', outcome: outcome(), field: { down: 1, yardsToGo: 10, ballOn: 25 },
  firstDown: false, end: null, captains: { A: undefined, B: undefined }, ...o,
});
