import { stationPosition, stations } from './routes';
import { berthQuality, brakeGuide, distanceToStop, initialState, step, type Control, type Simulation } from './simulation';

export const duties = [
  { name: 'Purple Line', first: 0, last: 36 },
  { name: 'Whitefield Sprint', first: 0, last: 2 },
  { name: 'City Underground', first: 18, last: 23 },
  { name: 'Western Run', first: 33, last: 36 },
] as const;
export type DailyDuty = {name:'Daily express';first:number;last:number;day:number;weather:Weather};
export type Duty = typeof duties[number] | DailyDuty;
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

// Every Bengaluru midnight, advance eleven stops around the 35 possible
// three-stop duties. Coprime step visits every pair of hops before repeating.
export function dailyDuty(now=Date.now()): DailyDuty {
  const day=Math.floor((now+5.5*3600000)/86400000);
  const first=day*11%(stations.length-2);
  return {name:'Daily express',first,last:first+2,day,weather:(['Sunset','Monsoon','Night'] as const)[day%3]};
}
export const dailyGoal=700;
export type DailyRecord={day:number;score:number;seconds:number;streak:number};
const dailyKey='metro:daily:v1';
export function dailyRecord(): DailyRecord | null {
  try {
    const r=JSON.parse(localStorage.getItem(dailyKey)||'null');
    return r && Number.isInteger(r.day) && Number.isInteger(r.streak) && r.streak>0 &&
      Number.isFinite(r.score) && r.score>=300 && r.score<=dailyGoal &&
      Number.isFinite(r.seconds) && r.seconds>0 ? r:null;
  } catch {return null;}
}
export function finishDaily(duty:DailyDuty, run:Run) {
  const last=dailyRecord();
  if(!run.complete || run.target!==duty.last || (last && last.day>duty.day))return last;
  const replay=last?.day===duty.day;
  if(replay && (last.score>run.score || (last.score===run.score && last.seconds<=run.elapsed)))return last;
  const streak=replay ? last.streak : last?.day===duty.day-1 ? last.streak+1 : 1;
  const record={day:duty.day,score:run.score,seconds:run.elapsed,streak};
  try {localStorage.setItem(dailyKey,JSON.stringify(record));}catch { /* Session only. */ }
  return record;
}
