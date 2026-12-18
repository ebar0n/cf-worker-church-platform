// "Noche de paz" (Franz Gruber, 1818, public domain) on a music box and a harp.
// Everything is synthesized here: no audio files.

// MIDI notes of the first two lines: each bulb plays the next one
const LIGHTS = [79, 81, 79, 76, 79, 81, 79, 76, 86, 86, 83, 84, 84, 79];

// The rest of the carol, for the open curtain: a line per four bars, 'note:beats'
const MELODY = `
  81:2 81:1 84:1.5 83:.5 81:1 79:1.5 81:.5 79:1 76:3
  81:2 81:1 84:1.5 83:.5 81:1 79:1.5 81:.5 79:1 76:3
  86:2 86:1 89:1.5 86:.5 83:1 84:3 88:3
  84:1.5 79:.5 76:1 79:1.5 77:.5 74:1 72:6`
  .trim()
  .split(/\s+/)
  .map((note) => note.split(':').map(Number));
const HARMONY = [...'FFCCFFCCGGCCCGCC']; // a chord per bar of three beats
const CHORDS: Record<string, number[]> = { C: [48, 55, 64], F: [53, 60, 69], G: [55, 62, 71] };
const BEAT = 0.56;

export interface Sound {
  /** Browsers only allow sound after a gesture: call it from every one */
  unlock(): void;
  /** The n-th light, from 1, plays the n-th note */
  light(n: number): void;
  /** The curtain opens and the stage goes on with the carol */
  curtain(): void;
  /** The curtain closes and the music fades */
  stop(): void;
  mute(muted: boolean): void;
  close(): void;
}

const frequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

// Karplus-Strong: a burst of noise going round a delay line sounds like a
// plucked string. The line only has whole samples; `rate` corrects the pitch
function harpString(ctx: AudioContext, midi: number) {
  const period = Math.round(ctx.sampleRate / frequency(midi));
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2.5, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let noise = 0;
  for (let i = 0; i < period; i++) {
    noise += (Math.random() * 2 - 1 - noise) * 0.35;
    data[i] = noise;
  }
  for (let i = period + 1; i < data.length; i++) {
    data[i] = (data[i - period] + data[i - period - 1]) * 0.4985;
  }
  for (let i = 0; i < data.length; i++) data[i] *= 1 - i / data.length; // no click at the end
  return { buffer, rate: (frequency(midi) * (period + 0.5)) / ctx.sampleRate };
}

function hall(ctx: AudioContext): AudioBuffer {
  const length = ctx.sampleRate * 2.4;
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (const channel of [0, 1]) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  }
  return buffer;
}

export function createSound(): Sound {
  let ctx: AudioContext | null = null;
  let master: GainNode;
  let song: GainNode | null = null;
  let air: AudioBuffer;
  let harp: Record<number, ReturnType<typeof harpString>>;
  let muted = false;
  // Phones keep audio locked until the finger is lifted: what was played in
  // that first gesture sounds right after it
  let waiting: number[] = [];
  let songWaiting = false;

  function partial(out: AudioNode, hz: number, at: number, peak: number, fade: number) {
    const osc = ctx!.createOscillator();
    const gain = ctx!.createGain();
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(peak, at + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + fade);
    osc.connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + fade);
  }

  function musicBox(out: AudioNode, midi: number, at: number) {
    const hz = frequency(midi);
    partial(out, hz, at, 0.2, 2.2);
    partial(out, hz * 2, at, 0.044, 1.1);
    partial(out, hz * 4.02, at, 0.032, 0.35);
  }

  /** The cloth runs along its rail and, `delay` seconds later, the carol goes on */
  function play(delay: number) {
    const now = ctx!.currentTime;
    const out = (song = ctx!.createGain());
    out.connect(master);

    const cloth = ctx!.createBufferSource();
    const soft = ctx!.createBiquadFilter();
    const swell = ctx!.createGain();
    cloth.buffer = air;
    cloth.playbackRate.value = 0.8;
    soft.frequency.value = 420;
    swell.gain.setValueAtTime(0, now);
    swell.gain.linearRampToValueAtTime(0.22, now + 0.5);
    swell.gain.linearRampToValueAtTime(0, now + 2.6);
    cloth.connect(soft).connect(swell).connect(out);
    cloth.start();

    let at = now + delay;
    for (const [midi, beats] of MELODY) {
      musicBox(out, midi, at);
      at += beats * BEAT;
    }
    HARMONY.forEach((chord, bar) =>
      CHORDS[chord].forEach((midi, i) => {
        const source = ctx!.createBufferSource();
        const gain = ctx!.createGain();
        source.buffer = harp[midi].buffer;
        source.playbackRate.value = harp[midi].rate;
        gain.gain.value = i ? 0.3 : 0.42;
        source.connect(gain).connect(out);
        source.start(now + delay + (bar * 3 + i) * BEAT);
      })
    );
  }

  return {
    unlock() {
      if (!window.AudioContext) return;
      if (!ctx) {
        ctx = new AudioContext();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : 0.9;
        air = hall(ctx);
        const echo = ctx.createConvolver();
        echo.buffer = air;
        const wet = ctx.createGain();
        wet.gain.value = 0.5;
        const limiter = ctx.createDynamicsCompressor();
        master.connect(limiter);
        master.connect(echo).connect(wet).connect(limiter);
        limiter.connect(ctx.destination);
        harp = {};
        for (const midi of Object.values(CHORDS).flat()) harp[midi] = harpString(ctx, midi);
      }
      if (ctx.state === 'running') return;
      ctx
        .resume()
        .then(() => {
          waiting.forEach((n, i) => musicBox(master, LIGHTS[n - 1], ctx!.currentTime + i * 0.1));
          if (songWaiting) play(waiting.length * 0.1 + 0.7);
          waiting = [];
          songWaiting = false;
        })
        .catch(() => {});
    },
    light(n) {
      if (ctx?.state === 'running') musicBox(master, LIGHTS[n - 1], ctx.currentTime);
      else if (ctx) waiting.push(n);
    },
    curtain() {
      if (ctx?.state === 'running') play(1);
      else if (ctx) songWaiting = true;
    },
    stop() {
      waiting = [];
      songWaiting = false;
      if (!ctx || !song) return;
      const old = song;
      song = null;
      old.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
      setTimeout(() => old.disconnect(), 1500);
    },
    mute(value) {
      muted = value;
      if (ctx) master.gain.setTargetAtTime(value ? 0 : 0.9, ctx.currentTime, 0.03);
    },
    close() {
      ctx?.close().catch(() => {});
      ctx = null;
    },
  };
}
