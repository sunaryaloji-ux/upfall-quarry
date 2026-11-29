// Sound, synthesised on the spot: a Web Audio oscillator and gain envelope per cue, so the game
// makes noise with no audio file and no request. Every call is wrapped, because a browser that has
// not seen a click yet, or has no audio at all, must never stop the game.

const CUES = {
  dig: { type: 'triangle', from: 210, to: 120, dur: 0.09, gain: 0.16 },
  place: { type: 'square', from: 150, to: 210, dur: 0.08, gain: 0.12 },
  gem: { type: 'triangle', from: 620, to: 980, dur: 0.24, gain: 0.2 },
  shard: { type: 'sine', from: 880, to: 1320, dur: 0.3, gain: 0.18 },
  warn: { type: 'sine', from: 520, to: 700, dur: 0.16, gain: 0.14 },
  flip: { type: 'sawtooth', from: 300, to: 90, dur: 0.55, gain: 0.16 },
  hurt: { type: 'sawtooth', from: 320, to: 70, dur: 0.4, gain: 0.18 },
  win: { type: 'triangle', from: 440, to: 1320, dur: 0.8, gain: 0.2 },
  beacon: { type: 'sine', from: 300, to: 900, dur: 0.6, gain: 0.16 },
};

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    try {
      if (!ctx) {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return null;
        ctx = new Ctor();
        master = ctx.createGain();
        master.gain.value = 0.55;
        master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch {
      return null;
    }
  }

  function tone(cue, shift = 0) {
    const context = ensure();
    if (!context || muted || !cue) return;
    try {
      const now = context.currentTime;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = cue.type;
      osc.frequency.setValueAtTime(cue.from * (1 + shift), now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, cue.to * (1 + shift)), now + cue.dur);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(cue.gain, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + cue.dur);
      osc.connect(gain).connect(master);
      osc.start(now);
      osc.stop(now + cue.dur + 0.02);
    } catch {
      // A cue that cannot be played is a cue skipped, never a crash.
    }
  }

  return {
    unlock() {
      ensure();
    },
    play(name, shift = 0) {
      tone(CUES[name], shift);
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
  };
}
