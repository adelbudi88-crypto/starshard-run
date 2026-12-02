// Tiny WebAudio bleeps, no audio files. The context is created lazily on the
// first user gesture (browsers block audio before one); in screenshot mode
// there is no gesture, so every call is a silent no-op there.
export function createAudio() {
  let context = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      context = new AC();
    } catch {
      context = null;
    }
    return context;
  }

  function blip(freq, dur, type, gain) {
    const ctx = ensure();
    if (ctx === null || ctx.state === 'suspended') return;
    try {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      amp.gain.setValueAtTime(gain, ctx.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch {
      // Audio is decoration: a failure here must never break the game.
    }
  }

  return {
    unlock() { ensure(); },
    shoot() { blip(880, 0.06, 'square', 0.03); },
    shard(combo) { blip(520 + combo * 90, 0.09, 'sine', 0.06); },
    hit() { blip(140, 0.22, 'sawtooth', 0.09); },
    boom() { blip(90, 0.3, 'sawtooth', 0.1); },
    wave() { blip(660, 0.12, 'triangle', 0.07); },
    shield() { blip(1040, 0.16, 'sine', 0.06); },
  };
}
