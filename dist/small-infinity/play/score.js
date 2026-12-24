// Small Infinity • an original, slowly drifting score in D major.
// Each row holds a voicing, then a few glass notes placed in an eight-beat phrase.
// Keeping the time in AudioContext seconds lets the piece pause with the garden.
const phrases = [
  [[38,45,54,62,64], [[.11,69],[1.38,76],[3.82,74],[6.25,69]]],
  [[35,42,54,57,62], [[.82,66],[3.50,69],[4.28,74]]],
  [[31,43,50,59,66], [[.63,71],[1.79,69],[4.58,62],[6.78,69]]],
  [[40,47,55,62,66], [[1.39,67],[3.68,64],[6.16,71]]],
  [[42,50,57,62,64], [[.25,69],[1.56,76],[3.62,78],[5.05,74]]],
  [[33,45,52,59,62], [[.83,76],[3.63,71],[4.92,69]]],
  [[31,43,50,57,59], [[1.68,62],[4.01,71],[6.43,74]]],
  [[38,45,54,59,64], [[.41,76],[1.32,69],[4.93,66]]],
  [[35,47,54,57,62], [[.69,74],[1.84,78],[3.36,76],[6.42,71]]],
  [[33,45,52,54,61], [[1.05,69],[2.48,73],[5.48,76]]],
  [[31,43,50,59,66], [[.82,74],[2.59,71],[3.96,69],[6.39,62]]],
  [[33,45,52,59,62], [[.55,64],[2.17,69],[5.21,71],[6.25,76]]]
];
const colors = {
  fly:   [1,    1,    1,    1,   1,   1],
  crawl: [1.12, 1.08, .95,  .67, .58, .72],
  cell:  [.72,  .88,  1.07, 1.2, 1.3, 1.17]
};

export function createScore(ctx, destination) {
  const chain = (node, output) => { node.connect(output); return node };
  const gain = (value, output) => {
    const node = chain(ctx.createGain(), output);
    node.gain.value = value;
    return node;
  };
  const out = gain(1, destination), mix = gain(1, out);
  const voices = colors.fly.map(value => gain(value, mix));
  const sources = new Set();
  // Two quiet, differently timed reflections. Dampen the high end on each return.
  const returns = [.433, .711].map((time, i) => {
    const echo = ctx.createDelay(1), shade = ctx.createBiquadFilter();
    echo.delayTime.value = time;
    shade.frequency.value = i ? 1350 : 2100;
    shade.Q.value = -.8;
    mix.connect(echo);
    echo.connect(shade);
    const feedback = gain(.29, echo);
    shade.connect(feedback);
    shade.connect(gain(i ? .115 : .174, out));
    return {echo,shade};
  });
  const wave = partials => ctx.createPeriodicWave(new Float32Array(partials.length), new Float32Array(partials));
  const warm = wave([0,1,.23,.102,.043,.024]);
  const glass = wave([0,1,.21,.027,.069,0,.012]);
  function tone(index, start, note, level, pan, timbre, cents, length, first) {
    const panner = chain(ctx.createStereoPanner(), voices[index]);
    panner.pan.value = pan;
    const env = gain(0,panner), source = chain(ctx.createOscillator(), env);
    source.setPeriodicWave(timbre);
    source.frequency.value = 440 * 2**((note-69+cents/100)/12);
    const a = env.gain;
    a.setValueAtTime(0,start);
    if (timbre === glass) {
      a.linearRampToValueAtTime(level,start+.071);
      a.exponentialRampToValueAtTime(.000015,start+length-.12);
    } else {
      const rise = first ? 1.37 : 3.48;
      a.linearRampToValueAtTime(level*.69,start+rise*.5);
      a.linearRampToValueAtTime(level,start+rise);
      a.linearRampToValueAtTime(level*.94,start+length-3.48);
      a.linearRampToValueAtTime(level*.62,start+length-1.74);
    }
    a.linearRampToValueAtTime(0,start+length);
    sources.add(source);
    source.onended = () => {
      source.disconnect(); env.disconnect(); panner.disconnect(); sources.delete(source);
    };
    source.start(start);
    source.stop(start+length+.04);
  }
  let phrase = 0, next = ctx.currentTime+.05, stopped = false;
  function schedule(){
    if (stopped || next > ctx.currentTime + 4) return;
    // Resync after an unusually long scheduling pause without replaying missed notes.
    const fresh = next < ctx.currentTime || phrase === 0;
    next = Math.max(next,ctx.currentTime+.02);
    const [chord, melody] = phrases[phrase%phrases.length];
    const beat = 1.43+.065*Math.sin(phrase*1.15);
    chord.forEach((note,i)=>{
      const level = [.025,.020,.017,.014,.011][i];
      const start = next+i*.065, pan = [-.08,.28,-.49,.53,-.37][i];
      const drift = 1.7+1.12*Math.sin(phrase*.8+i*2.1);
      tone(i,start,note,level,pan,warm,-drift,beat*8+3.48,fresh);
      tone(i,start,note,level*.58,-pan,warm,drift,beat*8+3.48,fresh);
    });
    melody.forEach(([at,note],j)=>{
      const level = (.015+.003*Math.cos(phrase*3.7+j*4.5))*2**((69-note)/24);
      const pan = .55*Math.sin(phrase*2.61+j*2-.4);
      tone(5,next+at*beat,note,level,pan,glass,.8,7.7);
      tone(5,next+at*beat+.045,note,level*.28,-pan,glass,-3.8,6.9);
    });
    next += 8*beat;
    phrase++;
  }
  schedule();
  const timer = setInterval(schedule,900);
  let mode = 'fly';
  return {
    setMode(value) {
      if(stopped || value===mode || !Object.hasOwn(colors,value)) return;
      mode = value;
      voices.forEach((v,i)=>v.gain.setTargetAtTime(colors[value][i],ctx.currentTime,.65));
    },
    dispose() {
      if(stopped)return;
      stopped = true;
      clearInterval(timer);
      out.gain.setTargetAtTime(0,ctx.currentTime,.012);
      for(const s of sources)s.stop(ctx.currentTime+.11);
      setTimeout(()=>{
        for(const {echo,shade} of returns){echo.disconnect();shade.disconnect()}
        mix.disconnect(); out.disconnect();
      },140);
    }
  };
}
