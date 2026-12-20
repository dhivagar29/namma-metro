import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, CloudRain, Gamepad2, Map, MapPin, Maximize, Minimize, Moon, Play, Sunset, Volume2, VolumeX, X } from 'lucide-react';
import { dailyDuty, dailyGoal, dailyRecord, duties, lengthKm, stopCount, type Duty, type Run, type Weather } from './duty';
import { kannada, stations, stationPosition, stationType } from './routes';

export function Tools({ muted, mute, children }: { muted: boolean; mute: () => void; children?: ReactNode }) {
  const [full, setFull] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const sync = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  return <div className="tools">
    {children}
    <button aria-label={muted ? 'Unmute sound' : 'Mute sound'} aria-pressed={muted} onClick={mute} title="Sound (M)">{muted ? <VolumeX/> : <Volume2/>}</button>
    {document.fullscreenEnabled && <button title={full ? 'Exit fullscreen' : 'Fullscreen'} onClick={() => full ? document.exitFullscreen() : document.documentElement.requestFullscreen()}>{full ? <Minimize/> : <Maximize/>}</button>}
  </div>;
}

const skies = { Sunset, Night: Moon, Monsoon: CloudRain };
const options = Object.keys(skies) as Weather[];
export function Conditions({ value, change }: { value: Weather; change: (value: Weather) => void }) {
  const Icon = skies[value];
  const move = (n: number) => change(options[(options.indexOf(value) + n + options.length) % options.length]);
  return <div className="conditions">
    <button aria-label="Previous conditions" onClick={() => move(-1)}><ChevronLeft/></button>
    <span aria-live="polite"><Icon/>{value}</span>
    <button aria-label="Next conditions" onClick={() => move(1)}><ChevronRight/></button>
  </div>;
}

export function Title({ duty, start, map, help, saved, resume, daily }: {
  duty: Duty; start: () => void; map: () => void; help: () => void; daily: () => void; saved: Run | null; resume: () => void;
}) {
  return <>
    <section className="title">
      <div className="wordmark">
        <div lang="kn">ನಮ್ಮ ಮೆಟ್ರೋ</div>
        <h1><span>Namma</span> <span>Metro</span></h1>
        <svg viewBox="0 0 400 30" aria-hidden="true">
          <path d="M0 19Q137 -2 395 4L357 7L383 8Q165 12 6 29L32 22Z"/>
          <path d="M124 24L332 11Q202 21 124 24Z"/>
        </svg>
      </div>
      <div className="line-info"><b>{duty.name}</b><span>{stopCount(duty)} stops</span><span>{lengthKm(duty)} km</span></div>
      <div className="menu-buttons">
        <button className="primary" onClick={start}><Play fill="currentColor"/>Start driving<ArrowRight/></button>
        <div className="pair"><button onClick={map}><Map/>Route map</button><button onClick={daily}><CalendarDays/>Daily</button><button onClick={help}><Gamepad2/>Controls</button></div>
        {saved && <button className="continue" onClick={resume}>Continue · {stations[saved.target]}<ArrowRight/></button>}
      </div>
    </section>
    <div className="place"><MapPin/>Bengaluru, India</div>
  </>;
}

export function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return <dialog ref={dialog} aria-labelledby="heading" onCancel={e => { e.preventDefault(); close(); }}
    onClick={e => { if (e.target === dialog.current) close(); }}>
    <article>
      <header><h2 id="heading">{title}</h2><button title="Close" onClick={close}><X/></button></header>
      {children}
    </article>
  </dialog>;
}

export function RouteMap({ duty, change, run, close, daily }: {
  duty: Duty; change: (d: Duty) => void; daily?:boolean; run?: Run; close: () => void;
}) {
  const [today] = useState(()=>dailyDuty());
  const [record] = useState(dailyRecord);
  const [selected, select] = useState(daily ? today : duty);
  const current = useRef<HTMLLIElement>(null);
  useEffect(() => { current.current?.scrollIntoView({ block: 'center' }); }, [selected]);
  return <Dialog title="Route map" close={close}>
    {!run && <div className="duties">{duties.map(d =>
      <button key={d.name} aria-pressed={d === selected} onClick={() => select(d)}>
        {d.name}<small>{stopCount(d)} stops · {lengthKm(d)} km</small>
      </button>)}
      <button className="daily" aria-pressed={'day' in selected} onClick={()=>select(today)}>
        Daily express · {today.weather}
        <small>{record?.day===today.day ? `Best ${record.score} pts · ${record.streak} day streak` : '3 stops · New route at midnight IST'}</small>
      </button>
    </div>}
    {'day' in selected && <p>Earn {dailyGoal} points with two clean stops and 120 m of coasting on each leg. Finish to extend your daily streak.</p>}
    <ol className="stations">
      {stations.map((name, i) => {
        if (i < selected.first || i > selected.last) return null;
        const active = (run?.target ?? selected.first) === i;
        return <li key={name} ref={active ? current : null} className={active ? 'current' : ''}>
          <i>{run && run.stops > i ? <Check size={15}/> : i + 1}</i>
          <div>{name}<small lang="kn">{kannada[i]}</small></div>
          <small>{stationType(i)}<br/>{((stationPosition(i) - stationPosition(selected.first)) / 1000).toFixed(2)} km</small>
        </li>;
      })}
    </ol>
    <button className="primary" onClick={() => { if (!run) change(selected); close(); }}>{run ? 'Back to drive' : 'Select route'}<ArrowRight/></button>
  </Dialog>;
}

export function Help({ close }: { close: () => void }) {
  return <Dialog title="Controls" close={close}>
    <p>Wait for boarding, close the doors and power up. Hold keys to drive, or tap the dashboard to stay in a mode.</p>
    <div className="keys">{[
      ['D', 'Open / close doors'], ['W ↑', 'Power · release to coast'], ['S ↓', 'Service brake'], ['Space', 'Emergency brake'],
      ['X', 'Coast · release latched power or brake'], ['C / 1–4', 'Cab / chase / front / trackside'], ['R', 'Metro FM · music on / off'], ['M', 'Sound on / off'], ['Esc', 'Pause / resume'],
    ].map(([key, text]) => <div key={key}><kbd>{key}</kbd>{text}</div>)}</div>
    <p>Serve each station for 100 points. Coast 120 m for 50 extra. Brake at the cue and stop within 5 m without automatic protection to build a streak (+100 to +500). Doors unlock within 8 m.</p>
    <p>Choose Daily express in the route map for a new three-stop challenge each day. In the brake guide, positive metres mean you’ll stop short. Ease off the brake to roll closer.</p>
    <button className="primary" onClick={close}>Got it<Check/></button>
  </Dialog>;
}
