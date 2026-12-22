// Evening ambience from math: a low breeze and two bell crickets. Browsers need a click before sound.
export function makeAmbience() {
  let ctx;
  return {
    start() {
      if (ctx) return;
      ctx = new AudioContext();
      const master = new GainNode(ctx, { gain: 0.7 }); master.connect(ctx.destination);
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = buffer.getChannelData(0);
      for (let i = 0, last = 0; i < d.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
      const wind = new AudioBufferSourceNode(ctx, { buffer, loop: true }), band = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 320, Q: 0.6 });
      const gust = new OscillatorNode(ctx, { frequency: 0.07 }), depth = new GainNode(ctx, { gain: 160 });
      gust.connect(depth).connect(band.frequency); gust.start();
      wind.connect(band).connect(new GainNode(ctx, { gain: 0.22 })).connect(master); wind.start();
      for (const [frequency, pan, every] of [[4150, -0.6, 2.9], [4480, 0.5, 4.1]]) {
        const tone = new OscillatorNode(ctx, { frequency }), level = new GainNode(ctx, { gain: 0 });
        tone.connect(level).connect(new StereoPannerNode(ctx, { pan })).connect(master); tone.start();
        const ring = () => { // a run of quick pulses that swells and fades
          const t = ctx.currentTime + 0.05;
          for (let i = 0; i < 22; i++) { level.gain.setValueAtTime(0.014 * Math.sin((Math.PI * (i + 1)) / 23), t + i * 0.055); level.gain.setTargetAtTime(0, t + i * 0.055 + 0.012, 0.012); }
          setTimeout(ring, (every + Math.random() * 2) * 1000);
        };
        ring();
      }
    },
  };
}
