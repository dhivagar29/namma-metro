// An original low-key, 96 BPM synth track. Schedule on the audio clock, not
// the render loop: even if a scenery chunk takes a frame, the beat stays put.
const progression = [
  [45, 52, 60, 64, 71], [41, 48, 57, 60, 64],
  [48, 55, 59, 64, 67], [43, 50, 57, 62, 67],
  [45, 52, 60, 64, 67], [41, 48, 57, 60, 67],
  [38, 45, 53, 60, 64], [40, 47, 56, 62, 71],
];

export class MetroFM {
  private readonly bus: GainNode;
  private timer?: ReturnType<typeof setInterval>;
  private beat = 0;
  private next = 0;

  constructor(private ctx: AudioContext, master: GainNode) {
    this.bus = ctx.createGain();
    this.bus.gain.value = 0;
    this.bus.connect(master);
  }
  private tone(note: number, start: number, length: number, level: number, attack = .015, kick = false) {
    const osc = this.ctx.createOscillator(), env = this.ctx.createGain();
    osc.type = kick || note < 55 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(440 * 2 ** ((note - 69) / 12), start);
    if (kick) osc.frequency.exponentialRampToValueAtTime(45, start + .125);
    env.gain.setValueAtTime(.0001, start);
    env.gain.linearRampToValueAtTime(level, start + attack);
    env.gain.exponentialRampToValueAtTime(.0001, start + length);
    osc.connect(env);
    env.connect(this.bus);
    osc.onended = () => { osc.disconnect(); env.disconnect(); };
    osc.start(start);
    osc.stop(start + length);
  }
  private schedule = () => {
    const now = this.ctx.currentTime;
    this.next = Math.max(this.next, now);
    while (this.next < now + .7) {
      const bar = Math.floor(this.beat / 8), step = this.beat % 8;
      const chord = progression[bar % progression.length];
      const t = this.next;
      if (!step) for (const note of chord.slice(1)) this.tone(note, t, 3.3, .09, .42);
      if (step % 2 === 0) this.tone(49, t, .28, .24, .004, true);
      if ([0,3,5,6].includes(step)) this.tone(chord[0] - 12, t, .69, .22);
      if (bar % 16 < 12 && step !== 4) {
        const note = chord[[2,3,4,3,2,1,2,3][step]] + (bar % 4 === 3 ? 12 : 0);
        this.tone(note, t, .56, .088);
        this.tone(note, t + .47, .48, .028);
      }
      this.beat++;
      this.next += 60 / 96 / 2;
    }
  };
  play(on: boolean) {
    if (on === (this.timer !== undefined)) return;
    if (on) {
      this.schedule();
      this.timer = setInterval(this.schedule, 200);
    } else {
      clearInterval(this.timer);
      this.timer = undefined;
    }
    this.bus.gain.setTargetAtTime(on ? .42 : 0, this.ctx.currentTime, .065);
  }
  duck(duringPA: boolean) {
    if (this.timer !== undefined) this.bus.gain.setTargetAtTime(duringPA ? .1 : .42, this.ctx.currentTime, .08);
  }
}
