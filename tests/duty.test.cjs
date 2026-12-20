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
