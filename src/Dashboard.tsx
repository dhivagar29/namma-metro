import { ChevronsUp, CircleStop, DoorOpen, Leaf, Minus, OctagonAlert, Star, Users } from 'lucide-react';
import { kannada, stations, stationPosition } from './routes';
import { berthQuality, distanceToStop, DOOR_CLOSE_TIME, DWELL, inZone, projectedStop, shouldAnnounce, type Control } from './simulation';
import { brakeCountdown, dailyGoal, clock, coastGoal, stopCount, type Duty, type Run } from './duty';

const modes = [
  ['brake', 'Brake', 'S', CircleStop],
  ['coast', 'Coast', 'X', Minus],
  ['power', 'Power', 'W', ChevronsUp],
] as const;

function guidance(run: Run, control: Control) {
  const distance = distanceToStop(run);
  const margin = brakeCountdown(run);
  if (run.closing) return `Doors closing · ${run.closing.toFixed(1)} s`;
  if (run.doors) return run.serviced ? 'Close doors to depart' : `Boarding · ${Math.ceil(DWELL - run.dwell)} s`;
  if (inZone(run)) return 'Open doors to board';
  if (control === 'emergency') return 'Emergency brake';
  if (run.atp) return 'Auto brake · ATP';
  if (!run.speed) return distance < 30 ? 'Ease up to the marker' : 'Apply power to depart';
  if (control === 'brake') {
    const offset=projectedStop(run);
    if(offset>5)return 'Release to coast';
    return offset< -5?'Braking · late':'Hold brake · on target';
  }
  if (margin <= 0) return 'Brake now';
  if (margin < run.speed * 5) return `Brake in ${Math.ceil(margin)} m`;
  if (run.speed > 20 && run.coast < coastGoal) return control==='power'?'Coast for bonus points':'Coasting · earn +50';
  if (run.coast>=coastGoal && control==='coast') return 'Coast bonus secured';
  return control === 'power' ? 'Power applied' : 'Coasting';
}

type Props = { run: Run; duty: Duty; control: Control; drive: (value: Control) => void; doors: () => void };
export function Dashboard({ run, duty, control, drive, doors }: Props) {
  const distance = distanceToStop(run);
  const aligned = inZone(run);
  const boarding = run.doors && !run.serviced;
  const speed = Math.round(run.speed * 3.6);
  const message = guidance(run, control);
  const progress = run.closing ? 1 - run.closing / DOOR_CLOSE_TIME : run.doors ? run.dwell / DWELL :
    1 - Math.max(0, distance) / (stationPosition(run.target) - stationPosition(run.target - 1));
  const quality = berthQuality(run);
  const margin=brakeCountdown(run);
  const guide=run.speed>0 && control!=='emergency' && !run.atp && (control==='brake'||margin<run.speed*7);
  const braking=control==='brake';
  const offset=projectedStop(run);
  const cue=braking ? offset : margin/Math.max(.01,run.speed);
  const note = run.target === duty.first ? 'Origin' : quality === 'protected' ? 'ATP stop' : quality === 'clean' ? 'Clean stop' : 'Aligned';
  return <>
    <div className="destination">
      <div className="eyebrow">{'day' in duty?'Daily express':run.doors ? 'At station' : 'Next station'} · {run.target - duty.first + 1} / {stopCount(duty)}</div>
      <h1>{stations[run.target]}</h1>
      <span lang="kn">{kannada[run.target]}</span>
      <div className="track"><i style={{width: `${progress * 100}%`}}/></div>
    </div>
    <div className="stats">
      <span><Star fill="currentColor"/>{run.score}{'day' in duty && `/${dailyGoal}`} pts</span>
      <span><Users/>{run.passengers}</span><span>{clock(run.elapsed)}</span>
    </div>
    {guide && <div className="brake-guide">
      <div>{braking?'Projected stop':'Brake in'} <b>{braking?
        `${Math.abs(offset).toFixed(1)} m ${offset>=0?'short':'long'}`:
        cue<=0?'NOW':`${cue.toFixed(1)} s`}</b></div>
      <div className={braking?'scale berth':'scale'}>
        <i style={{left:`${Math.max(1,Math.min(99,50+cue*(braking?2:7)))}%`}}/>
      </div>
    </div>}
    {shouldAnnounce(run) && <div className="announcement">Next: {stations[run.target]} · <span lang="kn">{kannada[run.target]}</span></div>}
    <section className="console" aria-label="Driver dashboard">
      <div className="speedometer">
        <strong>{speed.toString().padStart(2,'0')}</strong>
        <div>km/h<small>MAX 80</small></div>
        <div className="track"><i style={{width:`${speed / 80 * 100}%`}}/></div>
      </div>
      <div className="guidance">
        <b className={message === 'Brake now' || run.atp ? 'alert' : ''}>{message}</b>
        <small>{aligned ? <>{note}{run.streak>1 && ` ×${run.streak}`} · {run.lastAward ? `+${run.lastAward} pts` : `${Math.abs(distance).toFixed(1)} m`}</> :
          <>{distance < 10 ? distance.toFixed(1) : Math.ceil(distance)} m to stop · <span className={run.coast >= coastGoal ? 'earned' : ''}><Leaf/>{Math.min(coastGoal, Math.floor(run.coast))}/{coastGoal} m</span></>}</small>
      </div>
      <div className="buttons">
        <button className="doors" disabled={!!run.closing || boarding || !aligned} onClick={doors}>
          <DoorOpen/>{run.closing ? 'Closing' : boarding ? 'Boarding' : run.doors ? 'Close doors' : 'Open doors'}<kbd>D</kbd>
        </button>
        {modes.map(([value, label, key, Icon]) => <button key={value} className={value} disabled={run.doors || run.atp}
          aria-pressed={control === value} onClick={() => drive(value)}><Icon/>{label}{key && <kbd>{key}</kbd>}</button>)}
        <button className="emergency" aria-label="Emergency brake" title="Emergency brake (Space)" aria-pressed={control === 'emergency'} onClick={() => drive(control === 'emergency' ? 'coast' : 'emergency')}><OctagonAlert/><span>Emergency</span></button>
      </div>
    </section>
  </>;
}
