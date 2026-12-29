// Short arcade effects use transient envelopes, filtered noise and frequency sweeps.
// No audio node is started until the player's first gesture.
let context, out, noiseBuffer, track;
let settings = { music: false, sfx: false };
let listening = false, unlocked = false;
const times = Object.create(null);
const limits = { hit: .058, hurt: .085, select: .064, coin: .096, ko: .22, guard: .078 };
const musicURL = './assets/rush.mp3';

function openMixer() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC || context) return;
  context = new AC();
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.ratio.value = 8;
  limiter.attack.value = .002;
  limiter.release.value = .10;
  limiter.connect(context.destination);
  out = context.createGain();
  out.gain.value = .58;
  out.connect(limiter);
  noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const samples = noiseBuffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = 2 * Math.random() - 1;
}

function sync() {
  if (!unlocked) return;
  if (!settings.music || document.hidden || !musicURL) {
    track?.pause();
  } else {
    if (!track) {
      track = new Audio(musicURL);
      track.volume = .34;
      track.loop = true;
    }
    if (track.paused && !track.error) track.play()?.catch(() => {});
  }
  if (settings.sfx && !document.hidden) {
    try { openMixer(); } catch { return; }
    if (context && context.state !== 'running') context.resume().catch(() => {});
  }
  if (out) out.gain.setTargetAtTime(settings.sfx && !document.hidden ? .58 : 0, context.currentTime, .012);
}

export function setupSound(music, sfx) {
  settings = { music: !!music, sfx: !!sfx };
  if (!listening) {
    listening = true;
    const gesture = () => {
      if (unlocked && (!settings.sfx || context?.state === 'running')
          && (!settings.music || !musicURL || !track?.paused || track?.error)) return;
      unlocked = true;
      sync();
    };
    for (const event of ['pointerdown', 'keydown', 'touchend', 'click'])
      window.addEventListener(event, gesture, { passive: true, capture: true });
    document.addEventListener('visibilitychange', sync);
  }
  sync();
}

export function sound(name) {
  if (!settings.sfx || document.hidden || !context) return;
  const t = context.currentTime;
  if (t - (times[name] ?? -1) < (limits[name] ?? .05)) return;
  times[name] = t;

  // A pitch sweep shapes impact weight. The same curve on a bandpass filter
  // makes the attack hiss, leather smack and dash sound distinct.
  const sweep = (from, to, length, volume, shape = 'sine', delay = 0, attack = .002) => {
    const start = t + delay;
    const gain = context.createGain();
    let source, pitch;
    if (shape === 'noise') {
      source = context.createBufferSource();
      source.buffer = noiseBuffer;
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = .85;
      pitch = filter.frequency;
      source.connect(filter).connect(gain);
    } else {
      source = context.createOscillator();
      source.type = shape;
      pitch = source.frequency;
      source.connect(gain);
    }
    pitch.setValueAtTime(from, start);
    pitch.exponentialRampToValueAtTime(to, start + length);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + attack);
    gain.gain.exponentialRampToValueAtTime(.0001, start + length);
    gain.connect(out);
    source.start(start);
    source.stop(start + length + .005);
  };
  const thump = (weight) => {
    const random = .89 + Math.random() * .22;
    sweep(235 * random, 47, .22 * weight, .82, 'triangle');
    sweep(3900 * random, 490, .13 * weight, .94, 'noise');
    sweep(103, 35, .23 * weight, .54, 'sine', .018);
  };
  switch (name) {
    case 'select':
      sweep(720, 1380, .058, .2, 'square');
      break;
    case 'confirm':
      sweep(380, 1560, .11, .24, 'square');
      sweep(990, 2750, .15, .14, 'triangle', .055);
      break;
    case 'back':
      sweep(770, 176, .14, .19, 'square');
      break;
    case 'hit':
      thump(.92);
      break;
    case 'hurt':
      thump(1.5);
      sweep(240, 48, .32, .3, 'sawtooth', .01);
      break;
    case 'guard':
      sweep(5100, 1900, .08, .74, 'noise');
      sweep(1290, 1160, .27, .31, 'triangle');
      sweep(2900, 2620, .19, .17, 'sine', .002);
      break;
    case 'perfect':
      sweep(4300, 6800, .12, .43, 'noise');
      sweep(1760, 2400, .26, .22, 'sine', .018);
      sweep(3670, 3440, .39, .16, 'triangle', .032);
      break;
    case 'reply':
      sweep(340, 49, .31, .38, 'triangle');
      sweep(1250, 4500, .14, .32, 'noise', .035);
      break;
    case 'bounty':
      sweep(2580, 2860, .37, .16, 'sine', .13);
      sweep(3860, 3630, .3, .12, 'sine', .156);
      break;
    case 'dash':
      sweep(2100, 195, .24, .69, 'noise', 0, .04);
      break;
    case 'skill':
      sweep(445, 3840, .24, .9, 'noise', 0, .04);
      sweep(820, 125, .31, .29, 'triangle', .06);
      break;
    case 'ult':
      sweep(135, 2350, .40, .34, 'sawtooth', 0, .22);
      sweep(7000, 117, .74, 1.1, 'noise', .2, .04);
      sweep(196, 27, .86, .86, 'triangle', .21);
      break;
    case 'ko':
      sweep(96, 25, .54, .73, 'sine');
      sweep(1200, 65, .59, .64, 'noise', .02);
      break;
    case 'coin':
      sweep(2320, 2210, .1, .24);
      sweep(3340, 3150, .28, .14, 'sine', .048);
      break;
    case 'win':
      sweep(140, 1980, .36, .27, 'square', 0, .09);
      sweep(1270, 5610, .65, .62, 'noise', .04, .13);
      sweep(2930, 2890, .52, .21, 'sine', .19);
      break;
    case 'lose':
      sweep(690, 41, .83, .31, 'sawtooth');
      sweep(5100, 159, .7, .47, 'noise');
      break;
  }
}
