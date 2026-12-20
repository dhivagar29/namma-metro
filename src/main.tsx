import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowRight, Camera, Map, Pause, Play, Radio } from 'lucide-react';
import { audio } from './audio';
import { dailyGoal, dailyRecord, finishDaily, dailyDuty, advance, cameras, clock, duties, loadCheckpoint, newRun, saveCheckpoint, type Duty, type Run, type Weather } from './duty';
import { toggleDoors, type Control } from './simulation';
import { Conditions, Dialog, Help, RouteMap, Title, Tools } from './Menu';
import { Dashboard } from './Dashboard';
import '@fontsource/anton/latin-400.css';
import '@fontsource-variable/inter';
import './style.css';

const World = lazy(() => import('./World'));
type Panel = 'daily' | 'map' | 'help' | 'pause' | 'replace' | null;
const keys: Record<string, Control> = { KeyW: 'power', ArrowUp: 'power', KeyS: 'brake', ArrowDown: 'brake', Space: 'emergency' };

function App() {
  const [duty, setDuty] = useState<Duty>(duties[0]);
  const [weather, setWeather] = useState<Weather>('Sunset');
  const [record,setRecord] = useState(dailyRecord);
  const [saved, setSaved] = useState(loadCheckpoint);
  const [panel, show] = useState<Panel>(null);
  const [started, setStarted] = useState(false);
  const [ready, setReady] = useState(false);
  const [camera, setCamera] = useState(0);
  const [muted, setMuted] = useState(false);
  const [music, setMusic] = useState(false);
  const sim = useRef(newRun(duty));
  const stepTime = useRef(0);
  const input = useRef<Control>('coast');
  const [view, paint] = useState(sim.current);
  const [control, setControl] = useState<Control>('coast');
  const driving = started && ready && !panel && !view.complete;
  const loaded = useCallback(() => setReady(true), []);
  const drive = useCallback((value: Control) => {
    input.current = value;
    setControl(value);
  }, []);
  const doors = useCallback(() => {
    const next = toggleDoors(sim.current);
    if (next === sim.current) return;
    sim.current = next as Run;
    paint(sim.current);
    drive('coast');
  }, [drive]);
  const mute = useCallback(() => {
    audio.setMute(!muted);
    setMuted(!muted);
  }, [muted]);
  const cycle = () => setCamera(i => (i + 1) % cameras.length);
  const radio = useCallback(() => {
    if (!music && muted) mute();
    audio.setMusic(!music);
    setMusic(!music);
  }, [music, muted, mute]);
  function start(resume?: Run) {
    if (resume) setDuty(duties[0]);
    else if (duty === duties[0]) {
      saveCheckpoint(null);
      setSaved(null);
    }
    const service='day' in duty && !resume ? dailyDuty() : duty;
    if ('day' in service && !resume && 'day' in duty && service.day!==duty.day) {
      setDuty(service);
      setWeather(service.weather);
    }
    sim.current = resume ?? newRun(service);
    paint(sim.current);
    drive('coast');
    show(null);
    setStarted(true);
    audio.start(sim.current);
  }
  const begin = () => duty === duties[0] && saved ? show('replace') : start();
  function home() {
    setStarted(false);
    setReady(false);
    show(null);
  }

  useEffect(() => {
    function down(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (driving && keys[e.code]) e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'KeyM') mute();
      if (panel) return; // Escape is handled by the native dialog.
      if (!started && e.code === 'Enter' && !(e.target instanceof HTMLButtonElement)) begin();
      if (!driving) return;
      if (e.code === 'Escape') { e.preventDefault(); show('pause'); }
      if (e.code === 'KeyC') cycle();
      if (/^Digit[1-4]$/.test(e.code)) setCamera(Number(e.code.slice(-1))-1);
      if (e.code === 'KeyX' && input.current!=='emergency') drive('coast');
      if (e.code === 'KeyR') radio();
      if (e.code === 'KeyD') doors();
      if (keys[e.code] && input.current !== 'emergency') drive(keys[e.code]);
    }
    function up(e: KeyboardEvent) {
      if (keys[e.code] === input.current) drive('coast');
    }
    const blur = () => { if (started && !sim.current.complete && !panel) show('pause'); };
    const visibility = () => { if (document.hidden) blur(); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [started, driving, panel, mute, radio, drive, doors, saved, duty]);

  useEffect(() => {
    drive('coast');
    audio.setActive(driving);
    if (!driving) return;
    // Keep driving, sound cues and the dash responsive between slow GPU
    // frames. Physics still advances only in fixed 20 ms steps.
    let last = performance.now(), accumulator = 0, lastPaint = 0;
    stepTime.current=last;
    function tick() {
      const now=performance.now();
      accumulator += Math.min((now - last) / 1000, 1);
      last = now;
      while (accumulator >= .02) {
        const prev = sim.current;
        const next = sim.current = advance(prev, input.current, .02, duty);
        if (!prev.complete && next.complete && 'day' in duty) setRecord(finishDaily(duty,next));
        if (prev.stops !== next.stops && duty === duties[0]) {
          saveCheckpoint(next);
          setSaved(next.complete ? null : next);
        }
        accumulator -= .02;
      }
      stepTime.current=now-accumulator*1000;
      if (now - lastPaint >= 64) {
        paint(sim.current);
        audio.update(sim.current, input.current);
        lastPaint = now;
      }
    }
    const timer=window.setInterval(tick,20);
    return () => window.clearInterval(timer);
  }, [driving, duty, drive]);

  const close = () => show(null);
  const conditions = <Conditions value={weather} change={setWeather}/>;
  return <main className={started ? 'game' : `menu ${weather}`}>
    {started ? <>
      <Suspense fallback={null}>
        <World simulation={sim} stepTime={stepTime} control={input} paused={!driving} cameraMode={cameras[camera]} weather={weather} loaded={loaded}/>
      </Suspense>
      {!ready ? <div className="loading">Preparing your train…</div> : <>
        <div className="vignette"/>
        <Dashboard run={view} duty={duty} control={control} doors={doors} drive={drive}/>
        <Tools mute={mute} muted={muted}>
          <button title="Pause" onClick={() => show('pause')}><Pause fill="currentColor"/></button>
          <button title="Route map" onClick={() => show('map')}><Map/></button>
          <button title={`Camera: ${cameras[camera]} (C)`} onClick={cycle}><Camera/></button>
          <button className="radio" title="Metro FM · music (R)" aria-pressed={music} onClick={radio}><Radio/></button>
        </Tools>
      </>}
    </> : <>
      <Tools muted={muted} mute={mute}/>
      <Title daily={()=>show('daily')} duty={duty} start={begin} saved={saved} resume={() => start(saved!)} map={() => show('map')} help={() => show('help')}/>
      {conditions}
    </>}
    {(panel === 'map'||panel==='daily') && <RouteMap daily={panel==='daily'} duty={duty} change={d=>{setDuty(d);if('day' in d)setWeather(d.weather);}} run={started ? view : undefined} close={close}/>}
    {panel === 'help' && <Help close={() => show(started ? 'pause' : null)}/>}
    {panel === 'replace' && <Dialog title="Start over?" close={close}>
      <p>A new Purple Line drive will replace your saved stop. You can also continue your previous drive.</p>
      <button className="primary" onClick={() => start(saved!)}>Continue<ArrowRight/></button>
      <button onClick={() => start()}>Start new drive</button>
    </Dialog>}
    {started && (panel === 'pause' || view.complete) && <Dialog title={view.complete ? 'Route complete' : 'Drive paused'} close={view.complete ? home : close}>
      <div className="summary"><b>{view.score} pts</b> {clock(view.elapsed)} · {view.passengers} passengers</div>
      <p>{duty.name} · {view.stops - duty.first} of {duty.last - duty.first + 1} served · {view.clean} clean {view.clean === 1 ? 'stop' : 'stops'}</p>
      {'day' in duty && <p className="daily-result">
        {view.score===dailyGoal?'Perfect run!':`Target · ${dailyGoal} pts`}
        {record?.day===duty.day && ` · Best ${record.score} pts in ${clock(record.seconds)} · ${record.streak} day streak`}
      </p>}
      {!view.complete && conditions}
      <button className="primary" onClick={view.complete ? () => start() : close}><Play fill="currentColor"/>{view.complete ? 'Drive again' : 'Resume drive'}<ArrowRight/></button>
      <div className="pair">
        {!view.complete && <button onClick={() => show('help')}>Controls</button>}
        <button onClick={home}>Main menu</button>
      </div>
      {!view.complete && <small>{duty === duties[0] ? 'Progress saves after boarding at each stop.' : 'Returning to the menu ends this short run.'}</small>}
    </Dialog>}
  </main>;
}
createRoot(document.getElementById('root')!).render(<App/>);
