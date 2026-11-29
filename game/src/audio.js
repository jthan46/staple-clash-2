// Synthesized sound only: every effect is an oscillator or a noise burst through Web
// Audio, so the game ships no sound files and makes no network request. The context is
// created on the first keypress (browsers stay silent until then) and every call before
// that is a no-op.

export function createAudio() {
  let ctx = null;

  function ensure() {
    if (ctx !== null) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      ctx = new AudioContext();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, duration, type, gain, slideTo) {
    const ac = ensure();
    if (ac === null) return;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), ac.currentTime + duration);
    amp.gain.setValueAtTime(gain, ac.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
    osc.connect(amp);
    amp.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + duration);
  }

  function noiseBurst(duration, gain, filterFreq) {
    const ac = ensure();
    if (ac === null) return;
    const length = Math.max(1, Math.floor(ac.sampleRate * duration));
    const buffer = ac.createBuffer(1, length, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ac.createBufferSource();
    source.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const amp = ac.createGain();
    amp.gain.value = gain;
    source.connect(filter);
    filter.connect(amp);
    amp.connect(ac.destination);
    source.start();
  }

  return {
    /** Call on the first keypress so the browser lets sound start. */
    unlock() {
      ensure();
    },
    /** A swing whoosh as an attack starts. */
    swing() {
      noiseBurst(0.09, 0.25, 900);
    },
    /** A hit: a thunk, heavier and lower for a heavy strike. */
    hit(heavy) {
      tone(heavy ? 90 : 140, heavy ? 0.18 : 0.1, 'triangle', heavy ? 0.5 : 0.35, 50);
      noiseBurst(0.07, heavy ? 0.4 : 0.25, heavy ? 500 : 1200);
    },
    /** A guard ping. */
    block() {
      tone(880, 0.08, 'sine', 0.25, 660);
      tone(1320, 0.06, 'sine', 0.12);
    },
    /** A projectile's zap. */
    shot() {
      tone(1200, 0.12, 'sawtooth', 0.15, 300);
    },
    /** Three falling notes for a knockout. */
    ko() {
      tone(392, 0.16, 'square', 0.22);
      setTimeout(() => tone(311, 0.16, 'square', 0.22), 140);
      setTimeout(() => tone(233, 0.3, 'square', 0.22), 280);
    },
    /** The round bell. */
    bell() {
      tone(1244, 0.5, 'sine', 0.3);
      tone(1866, 0.4, 'sine', 0.12);
    },
  };
}
