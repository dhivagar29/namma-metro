const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
function load(name) {
  const source = ts.transpileModule(fs.readFileSync(`src/${name}.ts`, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText;
  const module = {exports:{}};
  new Function('exports','module','require',source)(module.exports,module,id=>load(id.slice(2)));
  return module.exports;
}
const { duties, newRun, advance, brakeCountdown, saveCheckpoint, loadCheckpoint } = load('duty');
const { inZone, distanceToStop, toggleDoors } = load('simulation');
const { stationPosition } = load('routes');

for (const duty of duties) test(`${duty.name}: consecutive stops, one award per boarding, correct terminus`, () => {
  let run = newRun(duty);
  assert.equal(run.position, stationPosition(duty.first));
  let current = duty.first;
  for (let i=0; i<300000 && !run.complete; i++) {
    if ((run.doors && run.serviced && !run.closing) || (!run.doors && inZone(run))) run=toggleDoors(run);
    const next=advance(run, 'power', .02, duty);
    if (next.lastAward > run.lastAward) {
      assert.equal(next.target, current++);
      assert.equal(next.score-run.score,100);
    } else assert.equal(next.score,run.score);
    run=next;
  }
  assert.equal(current,duty.last+1);
  assert.equal(run.complete,true);
  assert.equal(run.clean,0);
  assert.equal(run.target,duty.last);
  assert.equal(advance(run,'power',.02,duty),run);
});

test('following the coast and brake cues can earn a clean stop on every hop', () => {
  const duty=duties[0];
  let run=newRun(duty), maxError=0;
  const tick=(control, count=1)=>{for(let i=0;i<count;i++)run=advance(run,control,.02,duty);};
  tick('coast',260);
  for(let i=1; i<=36; i++) {
    run=toggleDoors(run);
    tick('coast',130);
    assert.equal(run.target,i);
    while(run.speed<20 && run.elapsed<5000) tick('power');
    while(brakeCountdown(run)>0 && run.elapsed<5000) tick('coast');
    tick('coast',15);
    while(run.speed>0 && run.elapsed<5000) tick('brake');
    assert.equal(run.assisted,false);
    maxError=Math.max(maxError,Math.abs(distanceToStop(run)));
    assert.ok(maxError<=5);
    run=toggleDoors(run);
    tick('coast',260);
    assert.equal(run.clean,i);
    assert.equal(run.lastAward,150+100*Math.min(i,5));
  }
  console.log(`36 manual stops, maximum error ${maxError.toFixed(2)} m`);
});

test('checkpoints round-trip without awarding the origin twice, corrupt and finished saves are ignored', () => {
  let stored;
  global.localStorage={getItem:()=>stored,setItem:(_,v)=>stored=v,removeItem:()=>stored=null};
  const duty=duties[0];
  let run=newRun(duty);
  for(let i=0;i<260;i++) run=advance(run,'coast',.02,duty);
  saveCheckpoint(run);
  assert.deepEqual(loadCheckpoint(),run);
  assert.equal(advance(loadCheckpoint(),'power',.02,duty).score,100);
  saveCheckpoint({...run,position:1234});
  assert.equal(loadCheckpoint(),null);
  saveCheckpoint({...run,complete:true});
  assert.equal(stored,null);
  stored='broken';
  assert.equal(loadCheckpoint(),null);
  delete global.localStorage;
});

test('daily runs rotate all 35 start points at IST midnight and retain a personal best without touching checkpoints',()=>{
 const {dailyDuty,dailyRecord,finishDaily}=load('duty');
 const midnight=Date.UTC(2026,2,1,18,30);
 assert.equal(dailyDuty(midnight).day,dailyDuty(midnight-1).day+1);
 const month=Array.from({length:35},(_,i)=>dailyDuty(midnight+i*86400000));
 assert.equal(new Set(month.map(d=>d.first)).size,35);
 assert.ok(month.every(d=>d.first>=0&&d.last===d.first+2&&d.last<=36));
 const storage=new Map([['metro:purple:v1','saved']]);
 global.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
 try {
  const finish=(day,score,elapsed=200)=>finishDaily(month[day],{complete:true,target:month[day].last,score,elapsed});
  assert.equal(finishDaily(month[0],newRun(month[0])),null);
  assert.equal(finish(0,400).streak,1);
  assert.equal(finish(0,300).score,400);
  assert.equal(finish(0,700).score,700);
  assert.equal(finish(0,700,190).seconds,190);
  assert.equal(finish(1,300).streak,2);
  assert.equal(finish(3,300).streak,1);
  assert.equal(storage.get('metro:purple:v1'),'saved');
  storage.set('metro:daily:v1','invalid');assert.equal(dailyRecord(),null);
 } finally {delete global.localStorage;}
});

test('service brake prediction converges to physical stopping error as pressure builds',()=>{
 const {projectedStop,step}=load('simulation');
 for(const speed of [2,6,12,18,22]) {
  let s={...newRun(duties[0]),target:1,speed,doors:false};
  const predicted=[];
  while(s.speed>0 && s.elapsed<30){
   predicted.push(projectedStop(s));
   s=step(s,'brake',.02);
  }
  assert.ok(!s.assisted && s.speed===0);
  assert.ok(predicted.every(offset=>Math.abs(offset-distanceToStop(s))<.6));
 }
});
