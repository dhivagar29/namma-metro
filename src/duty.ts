import { stationPosition, stations } from './routes';
import { berthQuality, brakeGuide, distanceToStop, initialState, step, type Control, type Simulation } from './simulation';

export const duties = [
  { name: 'Purple Line', first: 0, last: 36 },
  { name: 'Whitefield Sprint', first: 0, last: 2 },
  { name: 'City Underground', first: 18, last: 23 },
  { name: 'Western Run', first: 33, last: 36 },
] as const;
export type Duty = typeof duties[number];
export type Weather = 'Sunset' | 'Night' | 'Monsoon';
export const cameras = ['Driver cab', 'Chase', 'Front view', 'Trackside'] as const;
export type Camera = typeof cameras[number];
export const lengthKm = (duty: Duty) => ((stationPosition(duty.last) - stationPosition(duty.first)) / 1000).toFixed(1);
export const stopCount = (duty: Duty) => duty.last - duty.first + 1;
export const clock = (time: number) => `${Math.floor(time / 60).toString().padStart(2, '0')}:${Math.floor(time % 60).toString().padStart(2, '0')}`;

export type Run = Simulation & {
  score: number;
  clean: number;
  streak: number;
  coast: number;
  lastAward: number;
};

export function newRun(duty: Duty): Run {
  // stops is an absolute route cursor used by the crowd and audio.
  return { ...initialState(), target: duty.first, position: stationPosition(duty.first), stops: duty.first,
    score: 0, clean: 0, streak: 0, coast: 0, lastAward: 0 };
}

export const coastGoal = 120;
// Anticipate the driver's reaction to the cue. At 80 km/h, 300 ms covers 6.7 m.
export const brakeCountdown = (s: Simulation) => distanceToStop(s) - brakeGuide(s.speed) - s.speed * .3;
export function advance(run: Run, control: Control, dt: number, duty: Duty): Run {
  if (run.complete) return run;
  // step copies the whole state, including the running score.
  const next = step(run, control, dt) as Run;
  if (next.target !== run.target) {
    next.coast = 0;
    next.lastAward = 0;
  } else if (control === 'coast' && !next.atp) {
    next.coast += next.position - run.position;
  }
  if (next.stops > run.stops) {
    const clean = next.target !== duty.first && berthQuality(next) === 'clean';
    next.streak = clean ? run.streak + 1 : 0;
    if (clean) next.clean++;
    next.lastAward = 100 + (next.coast >= coastGoal ? 50 : 0) + Math.min(5, next.streak) * 100;
    next.score += next.lastAward;
    next.complete = next.target === duty.last;
  }
  return next;
}

const checkpoint = 'metro:purple:v1';
export function loadCheckpoint(): Run | null {
  try {
    const run: Run = JSON.parse(localStorage.getItem(checkpoint) || 'null');
    if (!run || !Object.keys(newRun(duties[0])).every(key => {
      const value = run[key as keyof Run];
      return typeof value === 'boolean' || Number.isFinite(value);
    })) return null;
    if (run.complete || !run.serviced || !run.doors || run.speed || run.closing ||
      !Number.isInteger(run.target) || run.target < 0 || run.target >= stations.length - 1 ||
      run.stops !== run.target + 1 || Math.abs(run.position - stationPosition(run.target)) > 8) return null;
    return run;
  } catch { return null; }
}

export function saveCheckpoint(run: Run | null) {
  try {
    if (run && !run.complete) localStorage.setItem(checkpoint, JSON.stringify(run));
    else localStorage.removeItem(checkpoint);
  } catch { /* Private browsing can disable local storage; the duty remains playable. */ }
}
