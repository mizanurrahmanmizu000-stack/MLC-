import {
  evaluateSpeedCurve,
  hasNonFlatSpeedCurve,
  type AudioFxState,
  type DemoLoopId,
  type EffectLayer,
} from '../types/studio';

const PITCH_WINDOW_SEC = 0.085;
const MAX_AUDIO_FILE_BYTES = 150 * 1024 * 1024; // 150 MB safety cap for mobile memory

interface ComputedAudioLayerParams {
  pitchDeltaSemitones: number;
  brightAirDb: number;
  bassBoostDb: number;
  bassFreqHz: number;
  robotMix: number;
  robotFreqHz: number;
  radioMix: number;
  radioDrive: number;
  echoMix: number;
  echoTimeSec: number;
  echoFeedback: number;
  chorusMix: number;
  chorusRateHz: number;
  lofiCutMultiplier: number;
  lofiVinylBoost: number;
  extraReverbMix: number;
  extraReverbDecay: number;
}

function computeLayeredAudioParams(layers: EffectLayer[]): ComputedAudioLayerParams {
  let pitchDeltaSemitones = 0;
  let brightAirDb = 0;
  let bassBoostDb = 0;
  let bassFreqHz = 110;
  let robotMix = 0;
  let robotFreqHz = 65;
  let radioMix = 0;
  let radioDrive = 1.5;
  let echoMix = 0;
  let echoTimeSec = 0.34;
  let echoFeedback = 0.36;
  let chorusMix = 0;
  let chorusRateHz = 0.9;
  let lofiCutMultiplier = 1;
  let lofiVinylBoost = 0;
  let extraReverbMix = 0;
  let extraReverbDecay = 0;

  for (const layer of layers) {
    if (!layer.enabled || layer.category === 'visual') continue;
    const inten = Math.max(0, Math.min(1, layer.intensity));
    const p2 = Math.max(0, Math.min(1, layer.param2));
    const p3 = Math.max(0, Math.min(1, layer.param3 ?? 0.5));

    switch (layer.kind) {
      case 'reverb': {
        extraReverbMix = Math.min(1, extraReverbMix + inten * 0.72);
        extraReverbDecay = Math.max(extraReverbDecay, 0.8 + p2 * 3.8);
        break;
      }
      case 'super-reverb': {
        extraReverbMix = Math.min(1, extraReverbMix + inten * 0.95);
        extraReverbDecay = Math.max(extraReverbDecay, 2.5 + p2 * 3.5);
        break;
      }
      case 'echo': {
        echoMix = Math.min(0.8, echoMix + inten * 0.68);
        echoTimeSec = 0.12 + p2 * 0.58;
        echoFeedback = 0.14 + p3 * 0.54;
        break;
      }
      case 'lofi-warmth': {
        const cutScale = 1 - inten * 0.8;
        lofiCutMultiplier = Math.min(lofiCutMultiplier, Math.max(0.16, cutScale));
        lofiVinylBoost = Math.min(0.65, lofiVinylBoost + p2 * 0.45 * (0.4 + inten * 0.6));
        break;
      }
      case 'bass-boost': {
        bassBoostDb = Math.min(14, bassBoostDb + inten * 11.5);
        bassFreqHz = 65 + p2 * 105;
        break;
      }
      case 'chorus': {
        chorusMix = Math.min(0.85, chorusMix + inten * 0.72);
        chorusRateHz = 0.25 + p2 * 2.1;
        break;
      }
      case 'voice-deep': {
        pitchDeltaSemitones += -(1.5 + p2 * 6.5) * inten;
        break;
      }
      case 'voice-bright': {
        pitchDeltaSemitones += (1.0 + p2 * 4.5) * inten;
        brightAirDb = Math.min(8, brightAirDb + inten * 5.5);
        break;
      }
      case 'voice-chipmunk': {
        pitchDeltaSemitones += (4.0 + p2 * 8.0) * inten;
        break;
      }
      case 'voice-robot': {
        robotMix = Math.min(0.95, robotMix + inten * 0.85);
        robotFreqHz = 32 + p2 * 105;
        break;
      }
      case 'voice-radio': {
        radioMix = Math.min(1, radioMix + inten);
        radioDrive = 1.2 + p2 * 4.5;
        break;
      }
    }
  }

  return {
    pitchDeltaSemitones: Math.max(-12, Math.min(14, pitchDeltaSemitones)),
    brightAirDb,
    bassBoostDb,
    bassFreqHz,
    robotMix,
    robotFreqHz,
    radioMix,
    radioDrive,
    echoMix,
    echoTimeSec,
    echoFeedback,
    chorusMix,
    chorusRateHz,
    lofiCutMultiplier,
    lofiVinylBoost,
    extraReverbMix,
    extraReverbDecay,
  };
}

function createRadioDistortionCurve(drive: number): Float32Array<ArrayBuffer> {
  const n = 256;
  const buf = new ArrayBuffer(n * 4);
  const curve = new Float32Array(buf);
  const k = Math.max(1, drive * 8);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

function createReverbImpulse(
  ctx: BaseAudioContext,
  decaySeconds: number
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const duration = Math.max(0.5, Math.min(6.0, decaySeconds));
  const length = Math.floor(sampleRate * duration);
  const impulse = ctx.createBuffer(2, length, sampleRate);
  const preDelaySamples = Math.floor(sampleRate * 0.018);

  let lpL = 0;
  let lpR = 0;
  const damp = 0.28;

  const chL = impulse.getChannelData(0);
  const chR = impulse.getChannelData(1);

  for (let i = 0; i < length; i++) {
    if (i < preDelaySamples) {
      chL[i] = 0;
      chR[i] = 0;
      continue;
    }
    const t = (i - preDelaySamples) / (length - preDelaySamples);
    const attack = Math.min(1, (i - preDelaySamples) / (sampleRate * 0.025));
    const env = attack * Math.pow(1 - t, 2.35);

    const nL = Math.random() * 2 - 1;
    const nR = Math.random() * 2 - 1;

    lpL = lpL + damp * (nL - lpL);
    lpR = lpR + damp * (nR - lpR);

    chL[i] = lpL * env;
    chR[i] = lpR * env;
  }

  return impulse;
}

function createVinylBuffer(ctx: BaseAudioContext): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const seconds = 6;
  const length = sampleRate * seconds;
  const buffer = ctx.createBuffer(2, length, sampleRate);

  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let popEnv = 0;
    let popSign = 1;
    const fadeSamples = Math.floor(sampleRate * 0.05);

    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      const pink = (b0 + b1 + b2 + white * 0.1848) * 0.032;

      if (Math.random() < 0.00055) {
        popEnv = 0.22 + Math.random() * 0.45;
        popSign = Math.random() > 0.5 ? 1 : -1;
      }
      const crackle = popEnv * popSign * (0.4 + Math.random() * 0.6);
      popEnv *= 0.86;

      const microTick = Math.random() < 0.0022 ? (Math.random() * 2 - 1) * 0.09 : 0;

      let loopFade = 1;
      if (i < fadeSamples) loopFade = i / fadeSamples;
      else if (i > length - fadeSamples) loopFade = (length - i) / fadeSamples;

      data[i] = (pink + crackle + microTick) * loopFade;
    }
  }

  return buffer;
}

function createRainBuffer(ctx: BaseAudioContext): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const seconds = 8;
  const length = sampleRate * seconds;
  const buffer = ctx.createBuffer(2, length, sampleRate);

  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let dropEnv = 0;
    let lp = 0;
    const fadeSamples = Math.floor(sampleRate * 0.1);

    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      const rainWash = (b0 + b1 + b2 + b3 + white * 0.5362) * 0.045;

      if (Math.random() < 0.0009) {
        dropEnv = 0.06 + Math.random() * 0.14;
      }
      const patter = (Math.random() * 2 - 1) * dropEnv;
      dropEnv *= 0.975;

      const raw = rainWash + patter;
      lp = lp + 0.35 * (raw - lp);

      let loopFade = 1;
      if (i < fadeSamples) loopFade = i / fadeSamples;
      else if (i > length - fadeSamples) loopFade = (length - i) / fadeSamples;

      data[i] = lp * loopFade;
    }
  }

  return buffer;
}

interface PitchShiftModBuffers {
  rampUp: AudioBuffer;
  halfSine: AudioBuffer;
}

function createPitchModBuffers(ctx: BaseAudioContext): PitchShiftModBuffers {
  const sr = ctx.sampleRate;
  const len = sr; // 1 second base period so playbackRate === frequency in Hz
  const rampUp = ctx.createBuffer(1, len, sr);
  const halfSine = ctx.createBuffer(1, len, sr);

  const upData = rampUp.getChannelData(0);
  const envData = halfSine.getChannelData(0);

  for (let i = 0; i < len; i++) {
    const p = i / len;
    upData[i] = p;
    envData[i] = Math.sin(Math.PI * p);
  }

  return { rampUp, halfSine };
}

/**
 * Dual-tap crossfaded pitch shifter whose nodes & modulation sources are
 * created once per session. When bypassed (ratio ~ 1.0), shifterInputGate is
 * muted to 0 so delay lines consume negligible CPU on mobile.
 */
class DualTapPitchShifter {
  readonly input: GainNode;
  readonly output: GainNode;

  private bypassGain: GainNode;
  private shifterInputGate: GainNode;
  private wetGain: GainNode;
  private delayA: DelayNode;
  private delayB: DelayNode;
  private tapGainA: GainNode;
  private tapGainB: GainNode;
  private rampScaleA: GainNode;
  private rampScaleB: GainNode;

  private modNodes: AudioBufferSourceNode[] = [];
  private ctx: BaseAudioContext;
  private buffers: PitchShiftModBuffers;
  private started = false;

  constructor(ctx: BaseAudioContext, buffers: PitchShiftModBuffers) {
    this.ctx = ctx;
    this.buffers = buffers;

    this.input = ctx.createGain();
    this.output = ctx.createGain();

    this.bypassGain = ctx.createGain();
    this.shifterInputGate = ctx.createGain();
    this.wetGain = ctx.createGain();
    this.bypassGain.gain.value = 1;
    this.shifterInputGate.gain.value = 0;
    this.wetGain.gain.value = 0;

    this.delayA = ctx.createDelay(0.25);
    this.delayB = ctx.createDelay(0.25);
    this.delayA.delayTime.value = 0;
    this.delayB.delayTime.value = 0;

    this.tapGainA = ctx.createGain();
    this.tapGainB = ctx.createGain();
    this.tapGainA.gain.value = 0;
    this.tapGainB.gain.value = 0;

    this.rampScaleA = ctx.createGain();
    this.rampScaleB = ctx.createGain();
    this.rampScaleA.gain.value = PITCH_WINDOW_SEC;
    this.rampScaleB.gain.value = PITCH_WINDOW_SEC;

    this.input.connect(this.bypassGain);
    this.bypassGain.connect(this.output);

    this.input.connect(this.shifterInputGate);
    this.shifterInputGate.connect(this.delayA);
    this.shifterInputGate.connect(this.delayB);
    this.delayA.connect(this.tapGainA);
    this.delayB.connect(this.tapGainB);
    this.tapGainA.connect(this.wetGain);
    this.tapGainB.connect(this.wetGain);
    this.wetGain.connect(this.output);

    this.rampScaleA.connect(this.delayA.delayTime);
    this.rampScaleB.connect(this.delayB.delayTime);
  }

  ensureStarted(when = 0, pitchRatio = 1): void {
    const diff = Math.abs(1 - pitchRatio);
    if (diff < 0.005) {
      // Remain bypassed with zero modulator CPU until pitch shift is actually needed
      this.setRatio(pitchRatio, when);
      return;
    }
    if (this.started) {
      this.setRatio(pitchRatio, when);
      return;
    }
    this.started = true;
    const freq = Math.max(0.05, diff / PITCH_WINDOW_SEC);

    const makeMod = (buf: AudioBuffer, offset: number): AudioBufferSourceNode => {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.playbackRate.value = freq;
      src.start(when, offset);
      return src;
    };

    const rA = makeMod(this.buffers.rampUp, 0);
    const rB = makeMod(this.buffers.rampUp, 0.5);
    const eA = makeMod(this.buffers.halfSine, 0);
    const eB = makeMod(this.buffers.halfSine, 0.5);

    rA.connect(this.rampScaleA);
    rB.connect(this.rampScaleB);
    eA.connect(this.tapGainA.gain);
    eB.connect(this.tapGainB.gain);

    this.modNodes = [rA, rB, eA, eB];
    this.setRatio(pitchRatio, when);
  }

  setRatio(pitchRatio: number, atTime = this.ctx.currentTime): void {
    const diff = Math.abs(1 - pitchRatio);
    const isRunning = !(this.ctx instanceof AudioContext) || this.ctx.state === 'running';

    if (diff < 0.005) {
      if (isRunning) {
        this.bypassGain.gain.setTargetAtTime(1, atTime, 0.02);
        this.shifterInputGate.gain.setTargetAtTime(0, atTime, 0.02);
        this.wetGain.gain.setTargetAtTime(0, atTime, 0.02);
      } else {
        this.bypassGain.gain.value = 1;
        this.shifterInputGate.gain.value = 0;
        this.wetGain.gain.value = 0;
      }
      return;
    }

    if (!this.started) {
      this.ensureStarted(atTime, pitchRatio);
      return;
    }

    const isPitchUp = pitchRatio >= 1;
    const baseDelay = isPitchUp ? PITCH_WINDOW_SEC : 0;
    const scale = isPitchUp ? -PITCH_WINDOW_SEC : PITCH_WINDOW_SEC;
    const freq = Math.max(0.05, diff / PITCH_WINDOW_SEC);

    if (isRunning) {
      this.delayA.delayTime.setTargetAtTime(baseDelay, atTime, 0.015);
      this.delayB.delayTime.setTargetAtTime(baseDelay, atTime, 0.015);
      this.rampScaleA.gain.setTargetAtTime(scale, atTime, 0.015);
      this.rampScaleB.gain.setTargetAtTime(scale, atTime, 0.015);
      for (const node of this.modNodes) {
        node.playbackRate.setTargetAtTime(freq, atTime, 0.015);
      }
      this.bypassGain.gain.setTargetAtTime(0, atTime, 0.02);
      this.shifterInputGate.gain.setTargetAtTime(1, atTime, 0.02);
      this.wetGain.gain.setTargetAtTime(1, atTime, 0.02);
    } else {
      this.delayA.delayTime.value = baseDelay;
      this.delayB.delayTime.value = baseDelay;
      this.rampScaleA.gain.value = scale;
      this.rampScaleB.gain.value = scale;
      for (const node of this.modNodes) {
        node.playbackRate.value = freq;
      }
      this.bypassGain.gain.value = 0;
      this.shifterInputGate.gain.value = 1;
      this.wetGain.gain.value = 1;
    }
  }

  disconnect(): void {
    for (const node of this.modNodes) {
      try {
        node.stop();
      } catch {
        // Ignore already stopped
      }
      node.disconnect();
      node.buffer = null;
    }
    this.modNodes = [];
    this.started = false;
    this.input.disconnect();
    this.output.disconnect();
  }
}

/**
 * Synthesizes one of 3 built-in Lo-Fi demo loops offline so the studio is
 * immediately playable with varied moods before uploading custom audio.
 */
export async function createDemoLofiBuffer(
  loopId: DemoLoopId = 'midnight-rhodes'
): Promise<AudioBuffer> {
  const sampleRate = 44100;
  const bpm = loopId === 'rainy-piano' ? 72 : loopId === 'cassette-guitar' ? 76 : 80;
  const beatDur = 60 / bpm;
  const bars = loopId === 'midnight-rhodes' ? 8 : 6;
  const beatsPerBar = 4;
  const totalDuration = bars * beatsPerBar * beatDur;
  const offCtx = new OfflineAudioContext(2, Math.floor(sampleRate * totalDuration), sampleRate);

  const master = offCtx.createGain();
  master.gain.value = 0.72;

  const warmFilter = offCtx.createBiquadFilter();
  warmFilter.type = 'lowpass';
  warmFilter.frequency.value = 5400;
  warmFilter.Q.value = 0.7;

  master.connect(warmFilter);
  warmFilter.connect(offCtx.destination);

  const chords = [
    [174.61, 220.0, 261.63, 329.63, 392.0],
    [164.81, 196.0, 246.94, 293.66, 392.0],
    [146.83, 174.61, 220.0, 261.63, 329.63],
    [130.81, 164.81, 196.0, 246.94, 293.66],
  ];
  const bassNotes = [87.31, 82.41, 73.42, 65.41];

  const scheduleRhodesChord = (freqs: number[], start: number, dur: number) => {
    freqs.forEach((freq, idx) => {
      const strumOffset = idx * 0.022;
      const t0 = start + strumOffset;
      const osc1 = offCtx.createOscillator();
      const osc2 = offCtx.createOscillator();
      const tineOsc = offCtx.createOscillator();

      osc1.type = 'sine';
      osc1.frequency.value = freq;
      osc2.type = 'triangle';
      osc2.frequency.value = freq * 2;
      tineOsc.type = 'sine';
      tineOsc.frequency.value = freq * 3;

      const g1 = offCtx.createGain();
      const g2 = offCtx.createGain();
      const gTine = offCtx.createGain();

      const vel = 0.11;
      g1.gain.setValueAtTime(0.0001, t0);
      g1.gain.linearRampToValueAtTime(vel, t0 + 0.018);
      g1.gain.exponentialRampToValueAtTime(vel * 0.55, t0 + dur * 0.6);
      g1.gain.exponentialRampToValueAtTime(0.0001, t0 + dur - 0.03);

      g2.gain.setValueAtTime(0.0001, t0);
      g2.gain.linearRampToValueAtTime(vel * 0.22, t0 + 0.012);
      g2.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.45);

      gTine.gain.setValueAtTime(0.0001, t0);
      gTine.gain.linearRampToValueAtTime(vel * 0.14, t0 + 0.004);
      gTine.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);

      const pan = offCtx.createStereoPanner();
      pan.pan.value = (idx - 2) * 0.14;

      osc1.connect(g1);
      osc2.connect(g2);
      tineOsc.connect(gTine);
      g1.connect(pan);
      g2.connect(pan);
      gTine.connect(pan);
      pan.connect(master);

      osc1.start(t0);
      osc2.start(t0);
      tineOsc.start(t0);
      osc1.stop(t0 + dur);
      osc2.stop(t0 + dur);
      tineOsc.stop(t0 + 0.15);
    });
  };

  const scheduleBass = (freq: number, start: number, dur: number) => {
    const osc = offCtx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    const lp = offCtx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 340;
    const g = offCtx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(0.26, start + 0.03);
    g.gain.exponentialRampToValueAtTime(0.16, start + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur - 0.02);

    osc.connect(lp);
    lp.connect(g);
    g.connect(master);
    osc.start(start);
    osc.stop(start + dur);
  };

  const noiseLen = Math.floor(sampleRate * 0.35);
  const noiseBuf = offCtx.createBuffer(1, noiseLen, sampleRate);
  const nData = noiseBuf.getChannelData(0);
  for (let i = 0; i < noiseLen; i++) nData[i] = Math.random() * 2 - 1;

  const scheduleKick = (time: number) => {
    const osc = offCtx.createOscillator();
    const g = offCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.09);
    g.gain.setValueAtTime(0.55, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.32);
    osc.connect(g);
    g.connect(master);
    osc.start(time);
    osc.stop(time + 0.34);
  };

  const scheduleSnare = (time: number) => {
    const src = offCtx.createBufferSource();
    src.buffer = noiseBuf;
    const bp = offCtx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1450;
    bp.Q.value = 0.85;
    const g = offCtx.createGain();
    g.gain.setValueAtTime(0.19, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);
    src.connect(bp);
    bp.connect(g);
    g.connect(master);
    src.start(time);
    src.stop(time + 0.18);
  };

  const scheduleHat = (time: number, accent: number) => {
    const src = offCtx.createBufferSource();
    src.buffer = noiseBuf;
    const hp = offCtx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 6200;
    const g = offCtx.createGain();
    g.gain.setValueAtTime(0.045 * accent, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
    src.connect(hp);
    hp.connect(g);
    g.connect(master);
    src.start(time);
    src.stop(time + 0.05);
  };

  const melodyNotes = [
    { bar: 4, beat: 1.5, freq: 659.25, dur: 0.9 },
    { bar: 4, beat: 3.0, freq: 587.33, dur: 0.7 },
    { bar: 5, beat: 0.5, freq: 523.25, dur: 1.4 },
    { bar: 6, beat: 1.5, freq: 440.0, dur: 0.8 },
    { bar: 6, beat: 3.0, freq: 523.25, dur: 0.7 },
    { bar: 7, beat: 0.5, freq: 493.88, dur: 1.6 },
  ];

  const effectiveChords =
    loopId === 'rainy-piano'
      ? [
          [196.0, 246.94, 293.66, 369.99, 440.0],
          [164.81, 196.0, 246.94, 293.66, 392.0],
          [146.83, 185.0, 220.0, 277.18, 329.63],
          [130.81, 164.81, 196.0, 246.94, 329.63],
        ]
      : loopId === 'cassette-guitar'
        ? [
            [146.83, 220.0, 261.63, 329.63, 392.0],
            [130.81, 196.0, 246.94, 293.66, 392.0],
            [110.0, 164.81, 220.0, 261.63, 329.63],
            [123.47, 174.61, 220.0, 261.63, 349.23],
          ]
        : chords;
  const effectiveBass =
    loopId === 'rainy-piano'
      ? [98.0, 82.41, 73.42, 65.41]
      : loopId === 'cassette-guitar'
        ? [73.42, 65.41, 55.0, 61.74]
        : bassNotes;

  for (let bar = 0; bar < bars; bar++) {
    const barStart = bar * beatsPerBar * beatDur;
    const chord = effectiveChords[bar % 4];
    const bass = effectiveBass[bar % 4];

    if (loopId === 'rainy-piano') {
      chord.forEach((f, idx) => {
        const t0 = barStart + idx * 0.14;
        const osc = offCtx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = f;
        const g = offCtx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.095, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + beatsPerBar * beatDur - 0.15);
        osc.connect(g);
        g.connect(master);
        osc.start(t0);
        osc.stop(t0 + beatsPerBar * beatDur);
      });
      scheduleBass(bass, barStart, beatDur * 3.5);
    } else {
      scheduleRhodesChord(chord, barStart, beatsPerBar * beatDur);
      scheduleBass(bass, barStart, beatDur * 2.2);
      scheduleBass(bass, barStart + beatDur * 2.5, beatDur * 1.4);

      scheduleKick(barStart);
      scheduleKick(barStart + beatDur * 1.5 + 0.015);
      scheduleKick(barStart + beatDur * 2.75 + 0.01);
      scheduleSnare(barStart + beatDur * 1.0);
      scheduleSnare(barStart + beatDur * 3.0);

      for (let eighth = 0; eighth < 8; eighth++) {
        const swing = eighth % 2 === 1 ? 0.024 : 0;
        const hatTime = barStart + eighth * (beatDur * 0.5) + swing;
        scheduleHat(hatTime, eighth % 2 === 0 ? 1 : 0.6);
      }
    }
  }

  for (const note of melodyNotes) {
    if (note.bar >= bars) continue;
    const t0 = (note.bar * beatsPerBar + note.beat) * beatDur;
    const osc = offCtx.createOscillator();
    osc.type = loopId === 'cassette-guitar' ? 'triangle' : 'sine';
    osc.frequency.value = note.freq;
    const g = offCtx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.065, t0 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + note.dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + note.dur + 0.02);
  }

  return await offCtx.startRendering();
}

export function extractWaveformPeaks(buffer: AudioBuffer, bars = 120): number[] {
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;
  const blockSize = Math.max(1, Math.floor(ch0.length / bars));
  const peaks: number[] = [];
  let maxPeak = 0.001;

  for (let i = 0; i < bars; i++) {
    const start = i * blockSize;
    const end = Math.min(ch0.length, start + blockSize);
    const step = Math.max(1, Math.floor((end - start) / 64));
    let peak = 0;
    for (let j = start; j < end; j += step) {
      const val = (Math.abs(ch0[j]) + Math.abs(ch1[j])) * 0.5;
      if (val > peak) peak = val;
    }
    if (peak > maxPeak) maxPeak = peak;
    peaks.push(peak);
  }

  return peaks.map((p) => Math.max(0.08, p / maxPeak));
}

/**
 * Analyzes an AudioBuffer to detect rhythmic beat timestamps and estimated BPM.
 */
export function detectAudioBeats(buffer: AudioBuffer): { bpm: number; beats: number[] } {
  const sr = buffer.sampleRate;
  const ch0 = buffer.getChannelData(0);
  const hopSamples = Math.max(256, Math.floor(sr * 0.04)); // 40ms analysis window
  const energies: number[] = [];

  for (let i = 0; i < ch0.length; i += hopSamples) {
    const end = Math.min(ch0.length, i + hopSamples);
    let sumSq = 0;
    for (let j = i; j < end; j += 2) {
      const s = ch0[j];
      sumSq += s * s;
    }
    energies.push(Math.sqrt(sumSq / Math.max(1, (end - i) / 2)));
  }

  const beats: number[] = [];
  const lookback = 8;
  const minBeatGapSec = 0.38;
  let lastBeatTime = -minBeatGapSec;

  for (let i = 2; i < energies.length - 1; i++) {
    const start = Math.max(0, i - lookback);
    let localSum = 0;
    for (let k = start; k < i; k++) localSum += energies[k];
    const localAvg = localSum / Math.max(1, i - start);
    const cur = energies[i];
    const prev = energies[i - 1];
    const next = energies[i + 1];
    const timeSec = (i * hopSamples) / sr;

    if (
      cur > prev &&
      cur >= next &&
      cur > localAvg * 1.32 &&
      cur > 0.035 &&
      timeSec - lastBeatTime >= minBeatGapSec
    ) {
      beats.push(Number(timeSec.toFixed(2)));
      lastBeatTime = timeSec;
    }
  }

  // Compute median interval BPM fallback if sparse
  let bpm = 80;
  if (beats.length >= 3) {
    const intervals: number[] = [];
    for (let i = 1; i < beats.length; i++) {
      const diff = beats[i] - beats[i - 1];
      if (diff >= 0.35 && diff <= 1.25) intervals.push(diff);
    }
    if (intervals.length > 0) {
      intervals.sort((a, b) => a - b);
      const med = intervals[Math.floor(intervals.length / 2)];
      bpm = Math.max(60, Math.min(145, Math.round(60 / med)));
    }
  }

  if (beats.length < 2 && buffer.duration > 1) {
    const step = 60 / bpm;
    for (let t = 0; t < buffer.duration; t += step) {
      beats.push(Number(t.toFixed(2)));
    }
  }

  return { bpm, beats: beats.slice(0, 120) };
}

export type PlayResult =
  | { started: true }
  | { started: false; reason: 'no-buffer' | 'blocked' };

interface CachedProcessedSegment {
  key: string;
  buffer: AudioBuffer;
  trimStart: number;
  trimEnd: number;
  trimSpan: number;
  scaledDuration: number;
  stepOutTimes: Float32Array;
}

function sourceToCachedOutputSec(seg: CachedProcessedSegment, srcSec: number): number {
  const clamped = Math.max(seg.trimStart, Math.min(seg.trimEnd, srcSec));
  if (seg.trimSpan <= 0.001) return 0;
  const norm = (clamped - seg.trimStart) / seg.trimSpan;
  const steps = seg.stepOutTimes.length - 1;
  const scaled = norm * steps;
  const idx = Math.min(steps - 1, Math.max(0, Math.floor(scaled)));
  const frac = scaled - idx;
  return seg.stepOutTimes[idx] + (seg.stepOutTimes[idx + 1] - seg.stepOutTimes[idx]) * frac;
}

function cachedOutputToSourceSec(seg: CachedProcessedSegment, outSec: number): number {
  if (seg.scaledDuration <= 0.001) return seg.trimStart;
  const clamped = Math.max(0, Math.min(seg.scaledDuration, outSec));
  const steps = seg.stepOutTimes.length - 1;
  for (let i = 0; i < steps; i++) {
    const t0 = seg.stepOutTimes[i];
    const t1 = seg.stepOutTimes[i + 1];
    if (clamped <= t1 || i === steps - 1) {
      const span = Math.max(1e-6, t1 - t0);
      const frac = Math.max(0, Math.min(1, (clamped - t0) / span));
      return seg.trimStart + ((i + frac) / steps) * seg.trimSpan;
    }
  }
  return seg.trimEnd;
}

export class LofiAudioEngine {
  private ctx: AudioContext | null = null;
  private buffer: AudioBuffer | null = null;
  private bufferId = 0;
  private vinylBuffer: AudioBuffer | null = null;
  private rainBuffer: AudioBuffer | null = null;
  private pitchModBuffers: PitchShiftModBuffers | null = null;
  private impulseCache = new Map<number, AudioBuffer>();
  private processedCache = new Map<string, CachedProcessedSegment>();

  private trackSource: AudioBufferSourceNode | null = null;
  private cachedSource: AudioBufferSourceNode | null = null;
  private vinylSource: AudioBufferSourceNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private pitchShifter: DualTapPitchShifter | null = null;

  private trimFadeGain: GainNode | null = null;
  private cachedBypassGain: GainNode | null = null;
  private noiseHumFilter: BiquadFilterNode | null = null;
  private noiseHissFilter: BiquadFilterNode | null = null;
  private voiceDryGain: GainNode | null = null;
  private voiceWetGain: GainNode | null = null;
  private voiceHighPass: BiquadFilterNode | null = null;
  private voiceMidPeak: BiquadFilterNode | null = null;
  private voiceLowPass: BiquadFilterNode | null = null;
  private voiceSumGain: GainNode | null = null;
  private enhancePresenceFilter: BiquadFilterNode | null = null;
  private enhanceWarmthFilter: BiquadFilterNode | null = null;
  private bassBoostFilter: BiquadFilterNode | null = null;
  private brightAirFilter: BiquadFilterNode | null = null;

  // Persistent Radio / Megaphone branch
  private radioDryGain: GainNode | null = null;
  private radioWetGain: GainNode | null = null;
  private radioHighPass: BiquadFilterNode | null = null;
  private radioPeakFilter: BiquadFilterNode | null = null;
  private radioLowPass: BiquadFilterNode | null = null;
  private radioShaper: WaveShaperNode | null = null;
  private radioOutSum: GainNode | null = null;

  // Persistent Robot / Metallic ring-modulator branch
  private robotDryGain: GainNode | null = null;
  private robotWetGain: GainNode | null = null;
  private robotModGain: GainNode | null = null;
  private robotOsc: OscillatorNode | null = null;
  private robotOscDepth: GainNode | null = null;
  private robotOutSum: GainNode | null = null;

  // Persistent Chorus branch
  private chorusDryGain: GainNode | null = null;
  private chorusWetGain: GainNode | null = null;
  private chorusDelayL: DelayNode | null = null;
  private chorusDelayR: DelayNode | null = null;
  private chorusLfo: OscillatorNode | null = null;
  private chorusLfoDepthL: GainNode | null = null;
  private chorusLfoDepthR: GainNode | null = null;
  private chorusOutSum: GainNode | null = null;

  // Persistent Echo / Delay branch
  private echoDryGain: GainNode | null = null;
  private echoWetGain: GainNode | null = null;
  private echoDelay: DelayNode | null = null;
  private echoDampFilter: BiquadFilterNode | null = null;
  private echoFeedbackGain: GainNode | null = null;

  private lowPassFilter: BiquadFilterNode | null = null;
  private dryGain: GainNode | null = null;
  private reverbSendGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private trackBusGain: GainNode | null = null;
  private vinylGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private ambienceGateGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private streamDest: MediaStreamAudioDestinationNode | null = null;

  private fx: AudioFxState;
  private effectLayers: EffectLayer[] = [];
  private lastAudioLayerSig = '';
  private lastRadioDrive = -1;
  private robotStarted = false;
  private chorusStarted = false;
  private vinylStarted = false;
  private rainStarted = false;
  private streamConnected = false;
  private playing = false;
  private loop = true;
  private anchorAudioTime = 0;
  private anchorTrackOffset = 0;
  private anchorCachedOutOffset = 0;
  private usingCachedSegment = false;
  private activeCachedSegment: CachedProcessedSegment | null = null;
  private lastReverbDecay = -1;
  private reverbDebounceTimer: number | null = null;
  private preRenderDebounceTimer: number | null = null;
  private crossfadeStopTimer: number | null = null;
  private trimSeekDebounceTimer: number | null = null;
  private preRenderSeq = 0;
  private curveTimer: number | null = null;
  private activeCurveSpeed = 1;
  private playSeq = 0;
  private freqBins = new Uint8Array(64);
  private onEndedCallback: (() => void) | null = null;
  private onInterruptedCallback: (() => void) | null = null;

  constructor(initialFx: AudioFxState) {
    this.fx = { ...initialFx };
    this.activeCurveSpeed = initialFx.speed;
  }

  /**
   * Creates a single AudioContext with 'playback' latency hint for smooth
   * mobile playback and builds the entire FX chain once per session.
   */
  private ensureContext(): AudioContext {
    if (this.ctx && this.ctx.state === 'closed') {
      this.ctx = null;
    }

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

      try {
        this.ctx = new AudioCtx({ latencyHint: 'playback' });
      } catch {
        this.ctx = new AudioCtx();
      }

      this.ctx.onstatechange = () => {
        if (!this.ctx) return;
        const st = this.ctx.state as string;
        if (this.playing && (st === 'suspended' || st === 'interrupted')) {
          this.anchorTrackOffset = this.getCurrentTime();
          this.playing = false;
          this.stopCurveLoop();
          this.stopTrackSource();
          this.setAmbienceActive(false);
          this.onInterruptedCallback?.();
        }
      };

      this.trimFadeGain = this.ctx.createGain();
      this.trimFadeGain.gain.value = 1;

      this.cachedBypassGain = this.ctx.createGain();
      this.cachedBypassGain.gain.value = 0;

      // Reduce Noise (Hum highpass + Hiss lowpass)
      this.noiseHumFilter = this.ctx.createBiquadFilter();
      this.noiseHumFilter.type = 'highpass';
      this.noiseHumFilter.frequency.value = 24;
      this.noiseHissFilter = this.ctx.createBiquadFilter();
      this.noiseHissFilter.type = 'lowpass';
      this.noiseHissFilter.frequency.value = 19500;

      // Isolate Voice parallel focus branch
      this.voiceDryGain = this.ctx.createGain();
      this.voiceWetGain = this.ctx.createGain();
      this.voiceDryGain.gain.value = 1;
      this.voiceWetGain.gain.value = 0;
      this.voiceHighPass = this.ctx.createBiquadFilter();
      this.voiceHighPass.type = 'highpass';
      this.voiceHighPass.frequency.value = 210;
      this.voiceMidPeak = this.ctx.createBiquadFilter();
      this.voiceMidPeak.type = 'peaking';
      this.voiceMidPeak.frequency.value = 1650;
      this.voiceMidPeak.Q.value = 0.9;
      this.voiceMidPeak.gain.value = 6.0;
      this.voiceLowPass = this.ctx.createBiquadFilter();
      this.voiceLowPass.type = 'lowpass';
      this.voiceLowPass.frequency.value = 5200;
      this.voiceSumGain = this.ctx.createGain();

      // Enhance Voice presence & warmth filters
      this.enhancePresenceFilter = this.ctx.createBiquadFilter();
      this.enhancePresenceFilter.type = 'peaking';
      this.enhancePresenceFilter.frequency.value = 3100;
      this.enhancePresenceFilter.Q.value = 1.0;
      this.enhancePresenceFilter.gain.value = 0;

      this.enhanceWarmthFilter = this.ctx.createBiquadFilter();
      this.enhanceWarmthFilter.type = 'peaking';
      this.enhanceWarmthFilter.frequency.value = 220;
      this.enhanceWarmthFilter.Q.value = 1.1;
      this.enhanceWarmthFilter.gain.value = 0;

      this.bassBoostFilter = this.ctx.createBiquadFilter();
      this.bassBoostFilter.type = 'lowshelf';
      this.bassBoostFilter.frequency.value = 110;
      this.bassBoostFilter.gain.value = 0;

      this.brightAirFilter = this.ctx.createBiquadFilter();
      this.brightAirFilter.type = 'highshelf';
      this.brightAirFilter.frequency.value = 4200;
      this.brightAirFilter.gain.value = 0;

      // Radio / Megaphone branch (created once)
      this.radioDryGain = this.ctx.createGain();
      this.radioWetGain = this.ctx.createGain();
      this.radioDryGain.gain.value = 1;
      this.radioWetGain.gain.value = 0;
      this.radioHighPass = this.ctx.createBiquadFilter();
      this.radioHighPass.type = 'highpass';
      this.radioHighPass.frequency.value = 540;
      this.radioPeakFilter = this.ctx.createBiquadFilter();
      this.radioPeakFilter.type = 'peaking';
      this.radioPeakFilter.frequency.value = 1750;
      this.radioPeakFilter.Q.value = 2.1;
      this.radioPeakFilter.gain.value = 7.5;
      this.radioLowPass = this.ctx.createBiquadFilter();
      this.radioLowPass.type = 'lowpass';
      this.radioLowPass.frequency.value = 3100;
      this.radioShaper = this.ctx.createWaveShaper();
      this.radioShaper.curve = createRadioDistortionCurve(2.5);
      this.radioShaper.oversample = 'none';
      this.lastRadioDrive = 2.5;
      this.radioOutSum = this.ctx.createGain();

      // Robot / Metallic ring-modulator branch (created once, oscillator started lazily)
      this.robotDryGain = this.ctx.createGain();
      this.robotWetGain = this.ctx.createGain();
      this.robotDryGain.gain.value = 1;
      this.robotWetGain.gain.value = 0;
      this.robotModGain = this.ctx.createGain();
      this.robotModGain.gain.value = 0.2;
      this.robotOsc = this.ctx.createOscillator();
      this.robotOsc.type = 'sine';
      this.robotOsc.frequency.value = 65;
      this.robotOscDepth = this.ctx.createGain();
      this.robotOscDepth.gain.value = 0.85;
      this.robotOsc.connect(this.robotOscDepth);
      this.robotOscDepth.connect(this.robotModGain.gain);
      this.robotOutSum = this.ctx.createGain();

      // Chorus branch (created once, LFO started lazily)
      this.chorusDryGain = this.ctx.createGain();
      this.chorusWetGain = this.ctx.createGain();
      this.chorusDryGain.gain.value = 1;
      this.chorusWetGain.gain.value = 0;
      this.chorusDelayL = this.ctx.createDelay(0.1);
      this.chorusDelayL.delayTime.value = 0.015;
      this.chorusDelayR = this.ctx.createDelay(0.1);
      this.chorusDelayR.delayTime.value = 0.021;
      this.chorusLfo = this.ctx.createOscillator();
      this.chorusLfo.type = 'sine';
      this.chorusLfo.frequency.value = 0.9;
      this.chorusLfoDepthL = this.ctx.createGain();
      this.chorusLfoDepthL.gain.value = 0.004;
      this.chorusLfoDepthR = this.ctx.createGain();
      this.chorusLfoDepthR.gain.value = -0.004;
      this.chorusLfo.connect(this.chorusLfoDepthL);
      this.chorusLfo.connect(this.chorusLfoDepthR);
      this.chorusLfoDepthL.connect(this.chorusDelayL.delayTime);
      this.chorusLfoDepthR.connect(this.chorusDelayR.delayTime);
      this.chorusOutSum = this.ctx.createGain();

      // Echo / Delay branch (created once)
      this.echoDryGain = this.ctx.createGain();
      this.echoWetGain = this.ctx.createGain();
      this.echoDryGain.gain.value = 1;
      this.echoWetGain.gain.value = 0;
      this.echoDelay = this.ctx.createDelay(1.2);
      this.echoDelay.delayTime.value = 0.34;
      this.echoDampFilter = this.ctx.createBiquadFilter();
      this.echoDampFilter.type = 'lowpass';
      this.echoDampFilter.frequency.value = 3400;
      this.echoFeedbackGain = this.ctx.createGain();
      this.echoFeedbackGain.gain.value = 0.35;

      this.lowPassFilter = this.ctx.createBiquadFilter();
      this.lowPassFilter.type = 'lowpass';
      this.lowPassFilter.Q.value = 0.85;
      this.lowPassFilter.frequency.value = this.fx.lowPassHz;

      this.dryGain = this.ctx.createGain();
      this.reverbSendGain = this.ctx.createGain();
      this.wetGain = this.ctx.createGain();
      this.convolver = this.ctx.createConvolver();
      this.convolver.normalize = true;
      const initialIr = this.getOrCreateImpulse(this.ctx, this.fx.reverbDecay);
      this.convolver.buffer = initialIr;
      this.lastReverbDecay = Math.round(this.fx.reverbDecay * 5) / 5;

      this.trackBusGain = this.ctx.createGain();
      this.vinylGain = this.ctx.createGain();
      this.rainGain = this.ctx.createGain();
      this.ambienceGateGain = this.ctx.createGain();
      this.ambienceGateGain.gain.value = 0;

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -10;
      this.compressor.knee.value = 14;
      this.compressor.ratio.value = 2.5;
      this.compressor.attack.value = 0.015;
      this.compressor.release.value = 0.2;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.fx.masterVolume;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.82;
      this.freqBins = new Uint8Array(this.analyser.frequencyBinCount);

      this.pitchModBuffers = createPitchModBuffers(this.ctx);
      this.pitchShifter = new DualTapPitchShifter(this.ctx, this.pitchModBuffers);

      // Persistent Graph Wiring (never recreated on slider adjustments)
      this.pitchShifter.output.connect(this.trimFadeGain);
      this.trimFadeGain.connect(this.noiseHumFilter);
      this.noiseHumFilter.connect(this.noiseHissFilter);

      this.noiseHissFilter.connect(this.voiceDryGain);
      this.voiceDryGain.connect(this.voiceSumGain);
      this.noiseHissFilter.connect(this.voiceHighPass);
      this.voiceHighPass.connect(this.voiceMidPeak);
      this.voiceMidPeak.connect(this.voiceLowPass);
      this.voiceLowPass.connect(this.voiceWetGain);
      this.voiceWetGain.connect(this.voiceSumGain);

      this.voiceSumGain.connect(this.enhanceWarmthFilter);
      this.enhanceWarmthFilter.connect(this.enhancePresenceFilter);
      this.enhancePresenceFilter.connect(this.bassBoostFilter);
      this.bassBoostFilter.connect(this.brightAirFilter);

      // Radio branch wiring
      this.brightAirFilter.connect(this.radioDryGain);
      this.radioDryGain.connect(this.radioOutSum);
      this.brightAirFilter.connect(this.radioHighPass);
      this.radioHighPass.connect(this.radioPeakFilter);
      this.radioPeakFilter.connect(this.radioLowPass);
      this.radioLowPass.connect(this.radioShaper);
      this.radioShaper.connect(this.radioWetGain);
      this.radioWetGain.connect(this.radioOutSum);

      // Robot branch wiring
      this.radioOutSum.connect(this.robotDryGain);
      this.robotDryGain.connect(this.robotOutSum);
      this.radioOutSum.connect(this.robotModGain);
      this.robotModGain.connect(this.robotWetGain);
      this.robotWetGain.connect(this.robotOutSum);

      // Chorus branch wiring
      this.robotOutSum.connect(this.chorusDryGain);
      this.chorusDryGain.connect(this.chorusOutSum);
      this.robotOutSum.connect(this.chorusDelayL);
      this.robotOutSum.connect(this.chorusDelayR);
      this.chorusDelayL.connect(this.chorusWetGain);
      this.chorusDelayR.connect(this.chorusWetGain);
      this.chorusWetGain.connect(this.chorusOutSum);

      // Echo branch wiring
      this.chorusOutSum.connect(this.echoDryGain);
      this.echoDryGain.connect(this.lowPassFilter);
      this.chorusOutSum.connect(this.echoDelay);
      this.echoDelay.connect(this.echoDampFilter);
      this.echoDampFilter.connect(this.echoFeedbackGain);
      this.echoFeedbackGain.connect(this.echoDelay);
      this.echoDampFilter.connect(this.echoWetGain);
      this.echoWetGain.connect(this.lowPassFilter);

      this.lowPassFilter.connect(this.dryGain);
      this.lowPassFilter.connect(this.reverbSendGain);
      this.reverbSendGain.connect(this.convolver);
      this.convolver.connect(this.wetGain);
      this.dryGain.connect(this.trackBusGain);
      this.wetGain.connect(this.trackBusGain);

      this.trackBusGain.connect(this.compressor);
      this.cachedBypassGain.connect(this.compressor);
      this.vinylGain.connect(this.ambienceGateGain);
      this.rainGain.connect(this.ambienceGateGain);
      this.ambienceGateGain.connect(this.compressor);

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      this.applyFxImmediate();
    }
    return this.ctx;
  }

  private getOrCreateImpulse(ctx: AudioContext, decaySeconds: number): AudioBuffer {
    const quantized = Math.round(Math.max(0.6, Math.min(6.0, decaySeconds)) * 5) / 5;
    const cached = this.impulseCache.get(quantized);
    if (cached) return cached;
    // Cap cache size to prevent unbounded memory growth
    if (this.impulseCache.size >= 8) {
      const oldestKey = this.impulseCache.keys().next().value;
      if (typeof oldestKey === 'number') {
        this.impulseCache.delete(oldestKey);
      }
    }
    const ir = createReverbImpulse(ctx, quantized);
    this.impulseCache.set(quantized, ir);
    return ir;
  }

  /**
   * Safely resumes the single AudioContext during user interactions.
   */
  async ensureResumed(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (ctx.state === 'running') return true;
    try {
      await Promise.race([
        ctx.resume(),
        new Promise<void>((resolve) => window.setTimeout(resolve, 900)),
      ]);
    } catch {
      return false;
    }
    return (ctx.state as AudioContextState) === 'running';
  }

  unlock(): void {
    const ctx = this.ensureContext();
    if ((ctx.state as string) !== 'running') {
      void ctx.resume().catch(() => {
        // Browser may require a direct click on Play
      });
    }
  }

  private setParamSmooth(param: AudioParam, value: number, now: number, tau = 0.025): void {
    if (!this.ctx || this.ctx.state !== 'running') {
      param.value = value;
    } else {
      param.setTargetAtTime(value, now, tau);
    }
  }

  private computeAudioLayerSignature(layers: EffectLayer[]): string {
    const parts: string[] = [];
    for (const l of layers) {
      if (!l.enabled || l.category === 'visual') continue;
      parts.push(
        `${l.kind}:${l.intensity.toFixed(3)}:${l.param2.toFixed(3)}:${(l.param3 ?? 0.5).toFixed(3)}`
      );
    }
    return parts.join('|');
  }

  updateEffectLayers(layers: EffectLayer[]): void {
    const prevSig = this.lastAudioLayerSig;
    const nextSig = this.computeAudioLayerSignature(layers);
    this.effectLayers = layers;
    // Skip expensive audio node scheduling & cache invalidation on visual-only slider drags
    if (prevSig === nextSig) {
      return;
    }
    this.lastAudioLayerSig = nextSig;

    if (this.playing && this.usingCachedSegment) {
      const nextKey = this.computeProcessedSegmentKey(this.fx, layers);
      const cached = this.processedCache.get(nextKey);
      if (cached) {
        this.swapPlaybackToCached(cached);
      } else {
        this.switchBackToLiveChain();
      }
    }
    this.applyFxImmediate();
    this.scheduleSegmentPreRender();
  }

  private applyFxImmediate(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const lp = computeLayeredAudioParams(this.effectLayers);

    if (this.noiseHumFilter && this.noiseHissFilter) {
      const nr = Math.max(0, Math.min(1, this.fx.reduceNoise || 0));
      const humHz = nr > 0.01 ? 45 + nr * 95 : 24;
      const hissHz = nr > 0.01 ? 18500 - nr * 10500 : 19500;
      this.setParamSmooth(this.noiseHumFilter.frequency, humHz, now, 0.03);
      this.setParamSmooth(this.noiseHissFilter.frequency, hissHz, now, 0.03);
    }

    if (this.voiceDryGain && this.voiceWetGain) {
      const iso = Math.max(0, Math.min(1, this.fx.isolateVoice || 0));
      this.setParamSmooth(this.voiceDryGain.gain, Math.max(0.06, 1 - iso * 0.94), now, 0.03);
      this.setParamSmooth(this.voiceWetGain.gain, iso * 1.12, now, 0.03);
    }

    if (this.enhancePresenceFilter && this.enhanceWarmthFilter) {
      const enh = Math.max(0, Math.min(1, this.fx.enhanceVoice || 0));
      this.setParamSmooth(this.enhancePresenceFilter.gain, enh * 5.8, now, 0.03);
      this.setParamSmooth(this.enhanceWarmthFilter.gain, enh * 2.6, now, 0.03);
    }

    if (this.bassBoostFilter) {
      this.setParamSmooth(this.bassBoostFilter.frequency, lp.bassFreqHz, now, 0.03);
      this.setParamSmooth(this.bassBoostFilter.gain, lp.bassBoostDb, now, 0.03);
    }

    if (this.brightAirFilter) {
      this.setParamSmooth(this.brightAirFilter.gain, lp.brightAirDb, now, 0.03);
    }

    if (this.radioDryGain && this.radioWetGain && this.radioShaper) {
      this.setParamSmooth(this.radioDryGain.gain, Math.max(0.05, 1 - lp.radioMix * 0.9), now, 0.03);
      this.setParamSmooth(this.radioWetGain.gain, lp.radioMix * 1.15, now, 0.03);
      if (lp.radioMix > 0.01 && Math.abs(lp.radioDrive - this.lastRadioDrive) > 0.25) {
        this.lastRadioDrive = lp.radioDrive;
        this.radioShaper.curve = createRadioDistortionCurve(lp.radioDrive);
      }
    }

    if (this.robotDryGain && this.robotWetGain && this.robotOsc) {
      if (lp.robotMix > 0.01 && !this.robotStarted) {
        this.robotStarted = true;
        this.robotOsc.start(now);
      }
      this.setParamSmooth(this.robotDryGain.gain, 1 - lp.robotMix * 0.85, now, 0.03);
      this.setParamSmooth(this.robotWetGain.gain, lp.robotMix * 0.95, now, 0.03);
      this.setParamSmooth(this.robotOsc.frequency, lp.robotFreqHz, now, 0.025);
    }

    if (this.chorusWetGain && this.chorusLfo) {
      if (lp.chorusMix > 0.01 && !this.chorusStarted) {
        this.chorusStarted = true;
        this.chorusLfo.start(now);
      }
      this.setParamSmooth(this.chorusWetGain.gain, lp.chorusMix * 0.55, now, 0.03);
      this.setParamSmooth(this.chorusLfo.frequency, lp.chorusRateHz, now, 0.03);
    }

    if (this.echoWetGain && this.echoDelay && this.echoFeedbackGain) {
      this.setParamSmooth(this.echoDelay.delayTime, lp.echoTimeSec, now, 0.04);
      this.setParamSmooth(
        this.echoFeedbackGain.gain,
        lp.echoMix > 0.01 ? lp.echoFeedback : 0,
        now,
        0.03
      );
      this.setParamSmooth(this.echoWetGain.gain, lp.echoMix, now, 0.03);
    }

    if (this.lowPassFilter) {
      const targetHz = Math.max(400, this.fx.lowPassHz * lp.lofiCutMultiplier);
      this.setParamSmooth(this.lowPassFilter.frequency, targetHz, now, 0.025);
    }

    const totalReverbMix = Math.max(0, Math.min(1, this.fx.reverbMix + lp.extraReverbMix));
    const totalReverbDecay = Math.max(this.fx.reverbDecay, lp.extraReverbDecay);

    if (this.dryGain && this.wetGain && this.reverbSendGain) {
      const dry = Math.cos(totalReverbMix * Math.PI * 0.5);
      const wet = Math.sin(totalReverbMix * Math.PI * 0.5) * 1.15;
      this.setParamSmooth(this.dryGain.gain, dry, now, 0.03);
      this.setParamSmooth(this.wetGain.gain, wet, now, 0.03);
      this.setParamSmooth(this.reverbSendGain.gain, totalReverbMix > 0.01 ? 1 : 0, now, 0.03);
    }

    if (this.convolver && totalReverbMix > 0.01) {
      const quantized = Math.round(Math.max(0.6, Math.min(6.0, totalReverbDecay)) * 5) / 5;
      if (Math.abs(quantized - this.lastReverbDecay) >= 0.19) {
        if (this.reverbDebounceTimer !== null) {
          window.clearTimeout(this.reverbDebounceTimer);
        }
        this.reverbDebounceTimer = window.setTimeout(() => {
          this.reverbDebounceTimer = null;
          if (!this.ctx || !this.convolver) return;
          this.lastReverbDecay = quantized;
          this.convolver.buffer = this.getOrCreateImpulse(this.ctx, quantized);
        }, 220);
      }
    }

    if (this.vinylGain && this.ctx) {
      const effectiveVinyl = Math.min(1, this.fx.vinylVolume + lp.lofiVinylBoost);
      if (effectiveVinyl > 0.005 && !this.vinylStarted) {
        this.vinylStarted = true;
        if (!this.vinylBuffer) this.vinylBuffer = createVinylBuffer(this.ctx);
        this.vinylSource = this.ctx.createBufferSource();
        this.vinylSource.buffer = this.vinylBuffer;
        this.vinylSource.loop = true;
        this.vinylSource.connect(this.vinylGain);
        this.vinylSource.start(now);
      }
      this.setParamSmooth(this.vinylGain.gain, effectiveVinyl * 0.72, now, 0.03);
    }
    if (this.rainGain && this.ctx) {
      if (this.fx.rainVolume > 0.005 && !this.rainStarted) {
        this.rainStarted = true;
        if (!this.rainBuffer) this.rainBuffer = createRainBuffer(this.ctx);
        this.rainSource = this.ctx.createBufferSource();
        this.rainSource.buffer = this.rainBuffer;
        this.rainSource.loop = true;
        this.rainSource.connect(this.rainGain);
        this.rainSource.start(now);
      }
      this.setParamSmooth(this.rainGain.gain, this.fx.rainVolume * 0.85, now, 0.03);
    }
    if (this.masterGain) {
      this.setParamSmooth(this.masterGain.gain, this.fx.masterVolume, now, 0.02);
    }

    this.updateSpeedAndPitch(now, lp.pitchDeltaSemitones);
  }

  private computeCurveSpeedAt(trackTimeSec: number): number {
    if (!hasNonFlatSpeedCurve(this.fx.speedCurve, this.fx.speedCurvePoints) || !this.buffer) {
      return this.fx.speed;
    }
    const { start, span } = this.getTrimBounds();
    const norm = span > 0.05 ? Math.max(0, Math.min(1, (trackTimeSec - start) / span)) : 0;
    return evaluateSpeedCurve(
      this.fx.speedCurve,
      norm,
      this.fx.speed,
      this.fx.speedCurvePoints
    );
  }

  getEffectivePlaybackSpeed(): number {
    if (!hasNonFlatSpeedCurve(this.fx.speedCurve, this.fx.speedCurvePoints)) {
      return this.fx.speed;
    }
    if (this.usingCachedSegment) {
      return this.computeCurveSpeedAt(this.getCurrentTime());
    }
    return this.activeCurveSpeed;
  }

  private startCurveLoop(): void {
    this.stopCurveLoop();
    if (
      !this.playing ||
      this.usingCachedSegment ||
      !hasNonFlatSpeedCurve(this.fx.speedCurve, this.fx.speedCurvePoints)
    ) {
      this.activeCurveSpeed = this.fx.speed;
      return;
    }
    this.curveTimer = window.setInterval(() => {
      if (
        !this.playing ||
        this.usingCachedSegment ||
        !this.ctx ||
        !this.trackSource ||
        this.ctx.state !== 'running'
      ) {
        return;
      }
      const now = this.ctx.currentTime;
      const curTrackTime = this.getCurrentTime();
      const nextSpeed = this.computeCurveSpeedAt(curTrackTime);
      if (Math.abs(nextSpeed - this.activeCurveSpeed) > 0.012) {
        // Re-anchor playhead BEFORE changing playback speed so A/V sync stays tight
        this.anchorTrackOffset = curTrackTime;
        this.anchorAudioTime = now;
        this.activeCurveSpeed = nextSpeed;
        const lp = computeLayeredAudioParams(this.effectLayers);
        this.updateSpeedAndPitch(now, lp.pitchDeltaSemitones);
      }
    }, 65);
  }

  private stopCurveLoop(): void {
    if (this.curveTimer !== null) {
      window.clearInterval(this.curveTimer);
      this.curveTimer = null;
    }
  }

  private updateSpeedAndPitch(now: number, voicePitchDeltaSemitones = 0): void {
    if (!this.ctx || this.usingCachedSegment) return;
    const isCurved = hasNonFlatSpeedCurve(this.fx.speedCurve, this.fx.speedCurvePoints);
    const effectiveBaseSpeed = isCurved ? this.activeCurveSpeed : this.fx.speed;

    if (this.trackSource) {
      this.setParamSmooth(this.trackSource.playbackRate, effectiveBaseSpeed, now, 0.045);
      if (this.fx.tapeLink) {
        this.setParamSmooth(this.trackSource.detune, this.fx.pitchSemitones * 100, now, 0.03);
      } else {
        this.setParamSmooth(this.trackSource.detune, 0, now, 0.03);
      }
    }

    if (this.pitchShifter) {
      if (this.fx.tapeLink) {
        const voiceRatio = Math.pow(2, voicePitchDeltaSemitones / 12);
        this.pitchShifter.setRatio(voiceRatio, now);
      } else {
        const desiredPitchMultiplier = Math.pow(
          2,
          (this.fx.pitchSemitones + voicePitchDeltaSemitones) / 12
        );
        const compensationRatio = desiredPitchMultiplier / Math.max(0.2, effectiveBaseSpeed);
        this.pitchShifter.setRatio(compensationRatio, now);
      }
    }
  }

  private decodeArrayBuffer(ctx: AudioContext, arrayBuffer: ArrayBuffer): Promise<AudioBuffer> {
    return new Promise<AudioBuffer>((resolve, reject) => {
      let settled = false;
      const onResolve = (buf: AudioBuffer) => {
        if (!settled) {
          settled = true;
          resolve(buf);
        }
      };
      const onReject = (err: unknown) => {
        if (!settled) {
          settled = true;
          reject(err);
        }
      };

      try {
        const maybePromise = ctx.decodeAudioData(arrayBuffer, onResolve, onReject);
        if (maybePromise && typeof maybePromise.then === 'function') {
          maybePromise.then(onResolve, onReject);
        }
      } catch (err) {
        onReject(err);
      }
    });
  }

  async decodeAudioFile(file: File): Promise<AudioBuffer> {
    if (!file || file.size === 0) {
      throw new Error('The selected file is empty.');
    }
    if (file.size > MAX_AUDIO_FILE_BYTES) {
      throw new Error('Audio file exceeds 150 MB mobile memory limit.');
    }

    const ctx = this.ensureContext();
    const arrayBuffer = await file.arrayBuffer();
    if (!arrayBuffer || arrayBuffer.byteLength === 0) {
      throw new Error('Could not read audio data from the selected file.');
    }

    const decoded = await this.decodeArrayBuffer(ctx, arrayBuffer);
    if (!decoded || !Number.isFinite(decoded.duration) || decoded.duration <= 0) {
      throw new Error('Decoded audio track has zero duration.');
    }

    return decoded;
  }

  /**
   * Extracts and decodes the embedded audio track from a local video file (.mp4, .webm, .mov, .m4v)
   * onto a stereo Web Audio AudioBuffer ready for the studio timeline audio track.
   */
  async extractAudioFromVideoFile(file: File): Promise<AudioBuffer> {
    if (!file || file.size === 0) {
      throw new Error('The selected video file is empty.');
    }
    if (file.size > MAX_AUDIO_FILE_BYTES * 2) {
      throw new Error('Video file exceeds 300 MB browser audio extraction limit.');
    }
    const ctx = this.ensureContext();
    const arrayBuffer = await file.arrayBuffer();
    if (!arrayBuffer || arrayBuffer.byteLength === 0) {
      throw new Error('Could not read audio stream from video file.');
    }
    try {
      const decoded = await this.decodeArrayBuffer(ctx, arrayBuffer);
      if (!decoded || !Number.isFinite(decoded.duration) || decoded.duration <= 0) {
        throw new Error('Video audio track has zero duration.');
      }
      return decoded;
    } catch {
      throw new Error(
        'No readable audio stream found in this video (or codec not supported by browser).'
      );
    }
  }

  async decodeAudioBlob(blob: Blob): Promise<AudioBuffer> {
    if (!blob || blob.size === 0) {
      throw new Error('Recorded audio is empty.');
    }
    const ctx = this.ensureContext();
    const arrayBuffer = await blob.arrayBuffer();
    const decoded = await this.decodeArrayBuffer(ctx, arrayBuffer);
    if (!decoded || !Number.isFinite(decoded.duration) || decoded.duration <= 0) {
      throw new Error('Recorded audio has zero duration.');
    }
    return decoded;
  }

  setBuffer(buffer: AudioBuffer): void {
    this.playSeq++;
    this.preRenderSeq++;
    this.bufferId++;
    this.clearPendingTimers();
    this.stopTrackSource();
    this.stopCachedSource();
    this.usingCachedSegment = false;
    this.activeCachedSegment = null;
    this.processedCache.clear();
    this.buffer = null; // Release previous AudioBuffer for GC before assigning new one
    this.buffer = buffer;
    this.anchorTrackOffset = 0;
    this.anchorCachedOutOffset = 0;
    this.playing = false;
    this.setAmbienceActive(false);
  }

  getBuffer(): AudioBuffer | null {
    return this.buffer;
  }

  setOnEnded(cb: (() => void) | null): void {
    this.onEndedCallback = cb;
  }

  setOnInterrupted(cb: (() => void) | null): void {
    this.onInterruptedCallback = cb;
  }

  setLoop(enabled: boolean): void {
    const changed = this.loop !== enabled;
    this.loop = enabled;
    if (this.trackSource) {
      this.trackSource.loop = enabled;
    }
    if (this.cachedSource) {
      this.cachedSource.loop = enabled;
    }
    if (changed && this.fx.fadeOutSec > 0.04) {
      this.scheduleSegmentPreRender();
    }
  }

  isLooping(): boolean {
    return this.loop;
  }

  private clearPendingTimers(): void {
    if (this.preRenderDebounceTimer !== null) {
      window.clearTimeout(this.preRenderDebounceTimer);
      this.preRenderDebounceTimer = null;
    }
    if (this.crossfadeStopTimer !== null) {
      window.clearTimeout(this.crossfadeStopTimer);
      this.crossfadeStopTimer = null;
    }
    if (this.trimSeekDebounceTimer !== null) {
      window.clearTimeout(this.trimSeekDebounceTimer);
      this.trimSeekDebounceTimer = null;
    }
  }

  private getTrimBounds(fx: AudioFxState = this.fx): {
    start: number;
    end: number;
    span: number;
  } {
    const dur = this.buffer ? this.buffer.duration : 0;
    if (dur <= 0) return { start: 0, end: 0, span: 0 };
    const start = Math.max(0, Math.min(dur - 0.5, fx.trimStart || 0));
    const rawEnd = fx.trimEnd > 0.2 ? Math.min(dur, fx.trimEnd) : dur;
    const end = Math.max(start + 0.5, rawEnd);
    return { start, end, span: end - start };
  }

  private computeProcessedSegmentKey(
    fx: AudioFxState,
    layers: EffectLayer[]
  ): string {
    const { start, end } = this.getTrimBounds(fx);
    const audioLayerSig = this.computeAudioLayerSignature(layers);
    const curveName = fx.speedCurve ?? 'constant';
    const curvePts = hasNonFlatSpeedCurve(curveName, fx.speedCurvePoints)
      ? (fx.speedCurvePoints || []).map((n) => n.toFixed(2)).join(',')
      : 'flat';
    // Intentionally omit masterVolume, vinylVolume, and rainVolume so volume/ambience sliders
    // respond instantaneously through live nodes without invalidating the processed cache.
    return [
      `b${this.bufferId}`,
      `l${this.loop ? 1 : 0}`,
      `t${start.toFixed(2)}-${end.toFixed(2)}`,
      `f${(fx.fadeInSec || 0).toFixed(2)}-${(fx.fadeOutSec || 0).toFixed(2)}`,
      `s${fx.speed.toFixed(3)}`,
      `c${curveName}:${curvePts}`,
      `p${fx.pitchSemitones.toFixed(2)}:${fx.tapeLink ? 1 : 0}`,
      `lp${Math.round(fx.lowPassHz)}`,
      `rv${fx.reverbMix.toFixed(2)}:${fx.reverbDecay.toFixed(2)}`,
      `vc${(fx.isolateVoice || 0).toFixed(2)}:${(fx.enhanceVoice || 0).toFixed(2)}:${(fx.reduceNoise || 0).toFixed(2)}`,
      `ly${audioLayerSig}`,
    ].join('|');
  }

  private shouldPreRenderSegment(
    fx: AudioFxState,
    layers: EffectLayer[]
  ): boolean {
    if (!this.buffer || typeof OfflineAudioContext === 'undefined') return false;
    const { span } = this.getTrimBounds(fx);
    if (span < 0.5 || span > 180) return false;
    const lp = computeLayeredAudioParams(layers);
    const hasCurve = hasNonFlatSpeedCurve(fx.speedCurve, fx.speedCurvePoints);
    const needsPitchComp =
      (!fx.tapeLink && (Math.abs(fx.speed - 1) > 0.015 || Math.abs(fx.pitchSemitones) > 0.05)) ||
      Math.abs(lp.pitchDeltaSemitones) > 0.05;
    const totalReverbMix = Math.max(0, Math.min(1, fx.reverbMix + lp.extraReverbMix));
    const hasHeavyFx =
      totalReverbMix > 0.03 ||
      lp.chorusMix > 0.03 ||
      lp.echoMix > 0.03 ||
      lp.robotMix > 0.03 ||
      lp.radioMix > 0.03;
    return hasCurve || needsPitchComp || hasHeavyFx;
  }

  private scheduleSegmentPreRender(): void {
    if (this.preRenderDebounceTimer !== null) {
      window.clearTimeout(this.preRenderDebounceTimer);
      this.preRenderDebounceTimer = null;
    }
    if (!this.buffer || !this.shouldPreRenderSegment(this.fx, this.effectLayers)) {
      return;
    }
    const key = this.computeProcessedSegmentKey(this.fx, this.effectLayers);
    if (this.processedCache.has(key)) {
      return;
    }
    const seq = ++this.preRenderSeq;
    const targetBufId = this.bufferId;
    const fxSnap: AudioFxState = {
      ...this.fx,
      speedCurvePoints: this.fx.speedCurvePoints ? [...this.fx.speedCurvePoints] : undefined,
    };
    const layersSnap = this.effectLayers.map((l) => ({ ...l }));

    const loopSnap = this.loop;
    this.preRenderDebounceTimer = window.setTimeout(() => {
      this.preRenderDebounceTimer = null;
      void this.renderProcessedSegmentOffline(fxSnap, layersSnap, key, loopSnap)
        .then((cached) => {
          if (!cached || seq !== this.preRenderSeq || targetBufId !== this.bufferId) {
            return;
          }
          if (this.processedCache.size >= 5) {
            const oldest = this.processedCache.keys().next().value;
            if (typeof oldest === 'string') {
              this.processedCache.delete(oldest);
            }
          }
          this.processedCache.set(key, cached);

          // Hot-swap cleanly while playing (avoid mid-swap if MediaRecorder stream is recording)
          const liveKey = this.computeProcessedSegmentKey(this.fx, this.effectLayers);
          if (
            this.playing &&
            !this.usingCachedSegment &&
            !this.streamConnected &&
            liveKey === key
          ) {
            this.swapPlaybackToCached(cached);
          }
        })
        .catch(() => {
          // Safe fallback: persistent live chain keeps playing uninterrupted
        });
    }, 260);
  }

  private swapPlaybackToCached(cached: CachedProcessedSegment): void {
    if (!this.ctx || !this.cachedBypassGain || !this.trimFadeGain) return;
    const now = this.ctx.currentTime;
    const curSrc = this.getCurrentTime();
    const outOffset = sourceToCachedOutputSec(cached, curSrc);

    this.stopCachedSource();
    if (this.crossfadeStopTimer !== null) {
      window.clearTimeout(this.crossfadeStopTimer);
      this.crossfadeStopTimer = null;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = cached.buffer;
    src.loop = this.loop;
    if (this.loop && cached.scaledDuration > 0.1) {
      src.loopStart = 0;
      src.loopEnd = cached.scaledDuration;
    }
    src.connect(this.cachedBypassGain);

    src.onended = () => {
      if (this.cachedSource === src && !this.loop && this.playing) {
        this.playing = false;
        this.stopCurveLoop();
        this.anchorTrackOffset = cached.trimStart;
        this.anchorCachedOutOffset = 0;
        this.stopCachedSource();
        this.usingCachedSegment = false;
        this.activeCachedSegment = null;
        this.setAmbienceActive(false);
        this.onEndedCallback?.();
      }
    };

    const gCached = this.cachedBypassGain.gain;
    gCached.cancelScheduledValues(now);
    gCached.setValueAtTime(0.0001, now);
    gCached.linearRampToValueAtTime(1, now + 0.018);

    const gLive = this.trimFadeGain.gain;
    gLive.cancelScheduledValues(now);
    gLive.setValueAtTime(Math.max(0.0001, gLive.value), now);
    gLive.linearRampToValueAtTime(0.0001, now + 0.016);

    if (this.loop) {
      src.start(now, outOffset);
    } else {
      const remOut = Math.max(0.05, cached.scaledDuration - outOffset);
      src.start(now, outOffset, remOut);
    }

    this.cachedSource = src;
    this.activeCachedSegment = cached;
    this.usingCachedSegment = true;
    this.anchorAudioTime = now;
    this.anchorCachedOutOffset = outOffset;
    this.anchorTrackOffset = curSrc;
    this.stopCurveLoop();

    // Release live AudioBufferSourceNode smoothly after crossfade completes
    this.crossfadeStopTimer = window.setTimeout(() => {
      this.crossfadeStopTimer = null;
      if (this.usingCachedSegment) {
        this.stopTrackSource();
      }
    }, 28);
  }

  private switchBackToLiveChain(): void {
    if (!this.playing || !this.usingCachedSegment || !this.buffer || !this.ctx) return;
    const curSrc = this.getCurrentTime();
    this.stopCachedSource();
    if (this.cachedBypassGain) {
      const now = this.ctx.currentTime;
      this.cachedBypassGain.gain.cancelScheduledValues(now);
      this.cachedBypassGain.gain.setValueAtTime(0, now);
    }
    this.usingCachedSegment = false;
    this.activeCachedSegment = null;
    this.anchorTrackOffset = curSrc;
    void this.playLiveFromOffset(curSrc);
  }

  updateFx(nextFx: AudioFxState): void {
    const prevKey = this.computeProcessedSegmentKey(this.fx, this.effectLayers);
    const speedChanged = nextFx.speed !== this.fx.speed;
    const prevCurve = hasNonFlatSpeedCurve(this.fx.speedCurve, this.fx.speedCurvePoints);
    const nextCurve = hasNonFlatSpeedCurve(nextFx.speedCurve, nextFx.speedCurvePoints);
    const curveChanged =
      prevCurve !== nextCurve ||
      (nextFx.speedCurve ?? 'constant') !== (this.fx.speedCurve ?? 'constant') ||
      JSON.stringify(nextFx.speedCurvePoints || null) !==
        JSON.stringify(this.fx.speedCurvePoints || null);
    const linkChanged = nextFx.tapeLink !== this.fx.tapeLink;
    const pitchChanged = nextFx.pitchSemitones !== this.fx.pitchSemitones;
    const trimChanged =
      nextFx.trimStart !== this.fx.trimStart || nextFx.trimEnd !== this.fx.trimEnd;

    if (
      this.playing &&
      (speedChanged || curveChanged || linkChanged || pitchChanged) &&
      this.ctx
    ) {
      const curSrc = this.getCurrentTime();
      this.anchorTrackOffset = curSrc;
      this.anchorAudioTime = this.ctx.currentTime;
      if (this.usingCachedSegment && this.activeCachedSegment) {
        this.anchorCachedOutOffset = sourceToCachedOutputSec(this.activeCachedSegment, curSrc);
      }
    }

    this.fx = { ...nextFx };
    const nextKey = this.computeProcessedSegmentKey(this.fx, this.effectLayers);

    // Master Volume / Vinyl / Rain sliders never touch the cached audio segment!
    if (nextKey === prevKey) {
      this.applyFxImmediate();
      return;
    }

    this.activeCurveSpeed = this.computeCurveSpeedAt(this.anchorTrackOffset);

    if (this.playing && this.usingCachedSegment) {
      const hit = this.processedCache.get(nextKey);
      if (hit) {
        this.swapPlaybackToCached(hit);
        this.applyFxImmediate();
        return;
      }
      // Temporarily hand off once to persistent live chain for instant responsive slider dragging
      this.switchBackToLiveChain();
      this.scheduleSegmentPreRender();
      return;
    }

    if (this.playing && curveChanged) {
      if (!nextCurve) {
        this.stopCurveLoop();
      } else {
        this.startCurveLoop();
      }
    }

    if (trimChanged && this.trackSource && this.buffer) {
      const { start, end } = this.getTrimBounds();
      if (this.anchorTrackOffset < start || this.anchorTrackOffset >= end) {
        this.anchorTrackOffset = start;
        if (this.playing) {
          void this.playLiveFromOffset(start);
        }
      } else if (this.trackSource.loop) {
        if (this.trimSeekDebounceTimer !== null) {
          window.clearTimeout(this.trimSeekDebounceTimer);
        }
        this.trimSeekDebounceTimer = window.setTimeout(() => {
          this.trimSeekDebounceTimer = null;
          if (this.trackSource && this.trackSource.loop) {
            const b = this.getTrimBounds();
            this.trackSource.loopStart = b.start;
            this.trackSource.loopEnd = b.end;
          }
        }, 120);
      }
    }

    this.applyFxImmediate();
    this.scheduleSegmentPreRender();
  }

  getCurrentTime(): number {
    if (!this.buffer) return 0;
    if (this.usingCachedSegment && this.activeCachedSegment) {
      const seg = this.activeCachedSegment;
      if (!this.playing || !this.ctx || this.ctx.state !== 'running') {
        return Math.max(seg.trimStart, Math.min(seg.trimEnd, this.anchorTrackOffset));
      }
      const elapsedOut = Math.max(0, this.ctx.currentTime - this.anchorAudioTime);
      const rawOut = this.anchorCachedOutOffset + elapsedOut;
      const outPos =
        this.loop && seg.scaledDuration > 0.05
          ? ((rawOut % seg.scaledDuration) + seg.scaledDuration) % seg.scaledDuration
          : Math.min(seg.scaledDuration, rawOut);
      return cachedOutputToSourceSec(seg, outPos);
    }

    const { start, end, span } = this.getTrimBounds();
    if (!this.playing || !this.ctx || this.ctx.state !== 'running') {
      return Math.max(start, Math.min(end, this.anchorTrackOffset));
    }
    const elapsedAudio = Math.max(0, this.ctx.currentTime - this.anchorAudioTime);
    const isCurved = hasNonFlatSpeedCurve(this.fx.speedCurve, this.fx.speedCurvePoints);
    const baseSpeed = isCurved ? this.activeCurveSpeed : this.fx.speed;
    const effectiveRate = this.fx.tapeLink
      ? baseSpeed * Math.pow(2, this.fx.pitchSemitones / 12)
      : baseSpeed;
    const rawPos = this.anchorTrackOffset + elapsedAudio * effectiveRate;
    if (this.loop && span > 0) {
      return start + (((rawPos - start) % span + span) % span);
    }
    return Math.min(end, rawPos);
  }

  isPlaying(): boolean {
    return this.playing;
  }

  private setAmbienceActive(active: boolean): void {
    if (!this.ctx || !this.ambienceGateGain) return;
    this.setParamSmooth(this.ambienceGateGain.gain, active ? 1 : 0, this.ctx.currentTime, 0.03);
  }

  async play(fromOffset?: number): Promise<PlayResult> {
    if (!this.buffer) return { started: false, reason: 'no-buffer' };

    const seq = ++this.playSeq;
    const ctx = this.ensureContext();
    if (ctx.state !== 'running') {
      const isRunning = await this.ensureResumed();
      if (seq !== this.playSeq) {
        return { started: false, reason: 'blocked' };
      }
      if (!isRunning) {
        this.playing = false;
        this.stopCurveLoop();
        this.setAmbienceActive(false);
        return { started: false, reason: 'blocked' };
      }
    }

    const { start, end } = this.getTrimBounds();
    const startOffset =
      typeof fromOffset === 'number'
        ? Math.max(start, Math.min(end - 0.02, fromOffset))
        : this.anchorTrackOffset >= end - 0.03 || this.anchorTrackOffset < start
          ? start
          : this.anchorTrackOffset;

    const segKey = this.computeProcessedSegmentKey(this.fx, this.effectLayers);
    const cached = this.processedCache.get(segKey);
    if (cached && this.cachedBypassGain) {
      return this.playCachedFromOffset(cached, startOffset);
    }

    const res = this.playLiveFromOffset(startOffset);
    this.scheduleSegmentPreRender();
    return res;
  }

  private playCachedFromOffset(
    cached: CachedProcessedSegment,
    startOffset: number
  ): PlayResult {
    if (!this.ctx || !this.cachedBypassGain || !this.trimFadeGain) {
      return { started: false, reason: 'blocked' };
    }
    this.stopTrackSource();
    this.stopCachedSource();
    this.stopCurveLoop();

    const now = this.ctx.currentTime;
    const outOffset = sourceToCachedOutputSec(cached, startOffset);

    this.trimFadeGain.gain.cancelScheduledValues(now);
    this.trimFadeGain.gain.setValueAtTime(0, now);

    const gCached = this.cachedBypassGain.gain;
    gCached.cancelScheduledValues(now);
    gCached.setValueAtTime(0.001, now);
    gCached.linearRampToValueAtTime(1, now + 0.012);

    const src = this.ctx.createBufferSource();
    src.buffer = cached.buffer;
    src.loop = this.loop;
    if (this.loop && cached.scaledDuration > 0.1) {
      src.loopStart = 0;
      src.loopEnd = cached.scaledDuration;
    }
    src.connect(this.cachedBypassGain);

    src.onended = () => {
      if (this.cachedSource === src && !this.loop && this.playing) {
        this.playing = false;
        this.stopCurveLoop();
        this.anchorTrackOffset = cached.trimStart;
        this.anchorCachedOutOffset = 0;
        this.stopCachedSource();
        this.usingCachedSegment = false;
        this.activeCachedSegment = null;
        this.setAmbienceActive(false);
        this.onEndedCallback?.();
      }
    };

    if (this.loop) {
      src.start(now, outOffset);
    } else {
      const remOut = Math.max(0.05, cached.scaledDuration - outOffset);
      src.start(now, outOffset, remOut);
    }

    this.cachedSource = src;
    this.activeCachedSegment = cached;
    this.usingCachedSegment = true;
    this.anchorAudioTime = now;
    this.anchorCachedOutOffset = outOffset;
    this.anchorTrackOffset = startOffset;
    this.activeCurveSpeed = this.computeCurveSpeedAt(startOffset);
    this.playing = true;
    this.setAmbienceActive(true);
    this.applyFxImmediate();

    return { started: true };
  }

  private playLiveFromOffset(startOffset: number): PlayResult {
    if (!this.ctx || !this.buffer) {
      return { started: false, reason: 'blocked' };
    }
    this.stopTrackSource();
    this.stopCachedSource();
    this.usingCachedSegment = false;
    this.activeCachedSegment = null;

    const now = this.ctx.currentTime;
    if (this.cachedBypassGain) {
      this.cachedBypassGain.gain.cancelScheduledValues(now);
      this.cachedBypassGain.gain.setValueAtTime(0, now);
    }

    const { start, end, span } = this.getTrimBounds();
    const safeOffset = Math.max(start, Math.min(end - 0.05, startOffset));
    const initialCurveSpeed = this.computeCurveSpeedAt(safeOffset);
    this.activeCurveSpeed = initialCurveSpeed;

    const source = this.ctx.createBufferSource();
    source.buffer = this.buffer;
    source.loop = this.loop;
    if (this.loop) {
      source.loopStart = start;
      source.loopEnd = end;
    }
    source.playbackRate.value = initialCurveSpeed;
    source.detune.value = this.fx.tapeLink ? this.fx.pitchSemitones * 100 : 0;

    if (this.pitchShifter) {
      source.connect(this.pitchShifter.input);
    }

    const effectiveRate = this.fx.tapeLink
      ? initialCurveSpeed * Math.pow(2, this.fx.pitchSemitones / 12)
      : initialCurveSpeed;
    const remainingSourceSec = Math.max(0.05, end - safeOffset);
    const remainingScaledSec = remainingSourceSec / Math.max(0.2, effectiveRate);

    if (this.trimFadeGain) {
      const g = this.trimFadeGain.gain;
      g.cancelScheduledValues(now);
      const fadeIn =
        safeOffset <= start + 0.08 && this.fx.fadeInSec > 0.04
          ? Math.min(this.fx.fadeInSec, (span / Math.max(0.2, effectiveRate)) * 0.45)
          : 0;
      if (fadeIn > 0.02) {
        g.setValueAtTime(0.0001, now);
        g.linearRampToValueAtTime(1, now + fadeIn);
      } else {
        // Gentle 12ms anti-click ramp on start/seek
        g.setValueAtTime(0.001, now);
        g.linearRampToValueAtTime(1, now + 0.012);
      }

      if (!this.loop && this.fx.fadeOutSec > 0.04) {
        const fadeOut = Math.min(this.fx.fadeOutSec, remainingScaledSec * 0.48);
        const fadeStart = now + Math.max(fadeIn, remainingScaledSec - fadeOut);
        g.setValueAtTime(1, fadeStart);
        g.linearRampToValueAtTime(0.0001, now + remainingScaledSec);
      }
    }

    source.onended = () => {
      if (this.trackSource === source && !this.loop && this.playing) {
        this.playing = false;
        this.stopCurveLoop();
        this.anchorTrackOffset = start;
        this.stopTrackSource();
        this.setAmbienceActive(false);
        this.onEndedCallback?.();
      }
    };

    if (this.loop) {
      source.start(now, safeOffset);
    } else {
      source.start(now, safeOffset, remainingSourceSec);
    }
    this.trackSource = source;
    this.anchorAudioTime = now;
    this.anchorTrackOffset = safeOffset;
    this.playing = true;
    this.setAmbienceActive(true);
    this.applyFxImmediate();
    this.startCurveLoop();

    return { started: true };
  }

  pause(): void {
    this.playSeq++;
    if (!this.playing) return;
    this.anchorTrackOffset = this.getCurrentTime();
    this.playing = false;
    this.stopCurveLoop();
    this.stopTrackSource();
    this.stopCachedSource();
    this.usingCachedSegment = false;
    this.activeCachedSegment = null;
    this.setAmbienceActive(false);
  }

  seek(trackSeconds: number): void {
    if (!this.buffer) return;
    const { start, end } = this.getTrimBounds();
    const clamped = Math.max(start, Math.min(end - 0.02, trackSeconds));
    this.anchorTrackOffset = clamped;
    this.activeCurveSpeed = this.computeCurveSpeedAt(clamped);
    if (this.usingCachedSegment && this.activeCachedSegment) {
      this.anchorCachedOutOffset = sourceToCachedOutputSec(this.activeCachedSegment, clamped);
    }
    if (this.playing) {
      void this.play(clamped);
    }
  }

  stop(): void {
    this.playSeq++;
    this.playing = false;
    this.stopCurveLoop();
    const { start } = this.getTrimBounds();
    this.anchorTrackOffset = start;
    this.anchorCachedOutOffset = 0;
    this.activeCurveSpeed = this.computeCurveSpeedAt(start);
    this.stopTrackSource();
    this.stopCachedSource();
    this.usingCachedSegment = false;
    this.activeCachedSegment = null;
    this.setAmbienceActive(false);
  }

  private stopTrackSource(): void {
    if (this.trackSource) {
      const prev = this.trackSource;
      this.trackSource = null;
      prev.onended = null;
      try {
        prev.stop();
      } catch {
        // Ignore already stopped
      }
      prev.disconnect();
      prev.buffer = null;
    }
  }

  private stopCachedSource(): void {
    if (this.cachedSource) {
      const prev = this.cachedSource;
      this.cachedSource = null;
      prev.onended = null;
      try {
        prev.stop();
      } catch {
        // Ignore already stopped
      }
      prev.disconnect();
      prev.buffer = null;
    }
  }

  getAudioVisualMetrics(): { bassEnergy: number; bins: Uint8Array } {
    if (!this.analyser || !this.playing) {
      this.freqBins.fill(0);
      return { bassEnergy: 0, bins: this.freqBins };
    }
    this.analyser.getByteFrequencyData(this.freqBins);
    let bassSum = 0;
    const bassCount = Math.min(8, this.freqBins.length);
    for (let i = 0; i < bassCount; i++) {
      bassSum += this.freqBins[i];
    }
    const bassEnergy = bassSum / (bassCount * 255);
    return { bassEnergy, bins: this.freqBins };
  }

  getMediaStream(): MediaStream | null {
    const ctx = this.ensureContext();
    if (!this.streamDest) {
      this.streamDest = ctx.createMediaStreamDestination();
    }
    if (this.masterGain && !this.streamConnected) {
      this.masterGain.connect(this.streamDest);
      this.streamConnected = true;
    }
    return this.streamDest.stream;
  }

  releaseMediaStream(): void {
    if (this.masterGain && this.streamDest && this.streamConnected) {
      try {
        this.masterGain.disconnect(this.streamDest);
      } catch {
        // Ignore if already disconnected
      }
      this.streamConnected = false;
    }
  }

  private async renderProcessedSegmentOffline(
    fx: AudioFxState,
    layers: EffectLayer[],
    key: string,
    forLoop: boolean
  ): Promise<CachedProcessedSegment | null> {
    if (!this.buffer) return null;

    const lp = computeLayeredAudioParams(layers);
    const { start, end, span } = this.getTrimBounds(fx);
    const isCurved = hasNonFlatSpeedCurve(fx.speedCurve, fx.speedCurvePoints);
    const curve = fx.speedCurve ?? 'constant';
    const curveSteps = 48;
    const pitchMult = fx.tapeLink ? Math.pow(2, fx.pitchSemitones / 12) : 1;

    const stepOutTimes = new Float32Array(curveSteps + 1);
    const stepSamples: { outTime: number; speed: number }[] = [];
    const srcStep = span / curveSteps;
    let scaledDuration = 0;

    for (let i = 0; i < curveSteps; i++) {
      stepOutTimes[i] = scaledDuration;
      const norm = (i + 0.5) / curveSteps;
      const spd = isCurved
        ? Math.max(0.2, evaluateSpeedCurve(curve, norm, fx.speed, fx.speedCurvePoints))
        : Math.max(0.2, fx.speed);
      stepSamples.push({ outTime: scaledDuration, speed: spd });
      scaledDuration += srcStep / (spd * pitchMult);
    }
    stepOutTimes[curveSteps] = scaledDuration;

    if (!Number.isFinite(scaledDuration) || scaledDuration <= 0.1 || scaledDuration > 240) {
      return null;
    }

    const avgRate = Math.max(0.2, span / Math.max(0.05, scaledDuration));
    const sampleRate = Math.min(44100, this.buffer.sampleRate || 44100);
    const totalSamples = Math.max(1, Math.ceil(scaledDuration * sampleRate));
    const offCtx = new OfflineAudioContext(2, totalSamples, sampleRate);

    const source = offCtx.createBufferSource();
    source.buffer = this.buffer;
    if (!isCurved) {
      source.playbackRate.value = fx.speed;
    } else {
      const initialSpeed = evaluateSpeedCurve(curve, 0, fx.speed, fx.speedCurvePoints);
      source.playbackRate.setValueAtTime(initialSpeed, 0);
      for (const pt of stepSamples) {
        source.playbackRate.linearRampToValueAtTime(pt.speed, pt.outTime);
      }
      source.playbackRate.linearRampToValueAtTime(
        evaluateSpeedCurve(curve, 1, fx.speed, fx.speedCurvePoints),
        scaledDuration
      );
    }
    source.detune.value = fx.tapeLink ? fx.pitchSemitones * 100 : 0;

    const pitchBuffers = createPitchModBuffers(offCtx);
    const pitchShifter = new DualTapPitchShifter(offCtx, pitchBuffers);

    const trimFadeGain = offCtx.createGain();
    const fadeIn =
      fx.fadeInSec > 0.04 ? Math.min(fx.fadeInSec, scaledDuration * 0.45) : 0;
    const fadeOut =
      !forLoop && fx.fadeOutSec > 0.04
        ? Math.min(fx.fadeOutSec, scaledDuration * 0.45)
        : 0;
    if (fadeIn > 0.02) {
      trimFadeGain.gain.setValueAtTime(0.0001, 0);
      trimFadeGain.gain.linearRampToValueAtTime(1, fadeIn);
    } else {
      trimFadeGain.gain.setValueAtTime(1, 0);
    }
    if (fadeOut > 0.02) {
      const fadeOutStart = Math.max(fadeIn, scaledDuration - fadeOut);
      trimFadeGain.gain.setValueAtTime(1, fadeOutStart);
      trimFadeGain.gain.linearRampToValueAtTime(0.0001, scaledDuration);
    }

    const bassBoost = offCtx.createBiquadFilter();
    bassBoost.type = 'lowshelf';
    bassBoost.frequency.value = lp.bassFreqHz;
    bassBoost.gain.value = lp.bassBoostDb;

    const brightAir = offCtx.createBiquadFilter();
    brightAir.type = 'highshelf';
    brightAir.frequency.value = 4200;
    brightAir.gain.value = lp.brightAirDb;

    let stageOut: AudioNode = brightAir;

    if (lp.radioMix > 0.01) {
      const rDry = offCtx.createGain();
      const rWet = offCtx.createGain();
      const rSum = offCtx.createGain();
      rDry.gain.value = Math.max(0.05, 1 - lp.radioMix * 0.9);
      rWet.gain.value = lp.radioMix * 1.15;
      const rHp = offCtx.createBiquadFilter();
      rHp.type = 'highpass';
      rHp.frequency.value = 540;
      const rPk = offCtx.createBiquadFilter();
      rPk.type = 'peaking';
      rPk.frequency.value = 1750;
      rPk.Q.value = 2.1;
      rPk.gain.value = 7.5;
      const rLp = offCtx.createBiquadFilter();
      rLp.type = 'lowpass';
      rLp.frequency.value = 3100;
      const rShaper = offCtx.createWaveShaper();
      rShaper.curve = createRadioDistortionCurve(lp.radioDrive);

      stageOut.connect(rDry);
      rDry.connect(rSum);
      stageOut.connect(rHp);
      rHp.connect(rPk);
      rPk.connect(rLp);
      rLp.connect(rShaper);
      rShaper.connect(rWet);
      rWet.connect(rSum);
      stageOut = rSum;
    }

    if (lp.robotMix > 0.01) {
      const rbDry = offCtx.createGain();
      const rbWet = offCtx.createGain();
      const rbSum = offCtx.createGain();
      const rbMod = offCtx.createGain();
      rbDry.gain.value = 1 - lp.robotMix * 0.85;
      rbWet.gain.value = lp.robotMix * 0.95;
      rbMod.gain.value = 0.2;
      const rbOsc = offCtx.createOscillator();
      rbOsc.type = 'sine';
      rbOsc.frequency.value = lp.robotFreqHz;
      const rbDepth = offCtx.createGain();
      rbDepth.gain.value = 0.85;
      rbOsc.connect(rbDepth);
      rbDepth.connect(rbMod.gain);
      rbOsc.start(0);
      rbOsc.stop(scaledDuration);

      stageOut.connect(rbDry);
      rbDry.connect(rbSum);
      stageOut.connect(rbMod);
      rbMod.connect(rbWet);
      rbWet.connect(rbSum);
      stageOut = rbSum;
    }

    if (lp.chorusMix > 0.01) {
      const cDry = offCtx.createGain();
      const cWet = offCtx.createGain();
      const cSum = offCtx.createGain();
      cDry.gain.value = 1;
      cWet.gain.value = lp.chorusMix * 0.55;
      const cDelL = offCtx.createDelay(0.1);
      cDelL.delayTime.value = 0.015;
      const cDelR = offCtx.createDelay(0.1);
      cDelR.delayTime.value = 0.021;
      const cLfo = offCtx.createOscillator();
      cLfo.type = 'sine';
      cLfo.frequency.value = lp.chorusRateHz;
      const cDepthL = offCtx.createGain();
      cDepthL.gain.value = 0.004;
      const cDepthR = offCtx.createGain();
      cDepthR.gain.value = -0.004;
      cLfo.connect(cDepthL);
      cLfo.connect(cDepthR);
      cDepthL.connect(cDelL.delayTime);
      cDepthR.connect(cDelR.delayTime);
      cLfo.start(0);
      cLfo.stop(scaledDuration);

      stageOut.connect(cDry);
      cDry.connect(cSum);
      stageOut.connect(cDelL);
      stageOut.connect(cDelR);
      cDelL.connect(cWet);
      cDelR.connect(cWet);
      cWet.connect(cSum);
      stageOut = cSum;
    }

    if (lp.echoMix > 0.01) {
      const eDry = offCtx.createGain();
      const eWet = offCtx.createGain();
      const eSum = offCtx.createGain();
      eDry.gain.value = 1;
      eWet.gain.value = lp.echoMix;
      const eDel = offCtx.createDelay(1.2);
      eDel.delayTime.value = lp.echoTimeSec;
      const eDamp = offCtx.createBiquadFilter();
      eDamp.type = 'lowpass';
      eDamp.frequency.value = 3400;
      const eFb = offCtx.createGain();
      eFb.gain.value = lp.echoFeedback;

      stageOut.connect(eDry);
      eDry.connect(eSum);
      stageOut.connect(eDel);
      eDel.connect(eDamp);
      eDamp.connect(eFb);
      eFb.connect(eDel);
      eDamp.connect(eWet);
      eWet.connect(eSum);
      stageOut = eSum;
    }

    const lowPass = offCtx.createBiquadFilter();
    lowPass.type = 'lowpass';
    lowPass.Q.value = 0.85;
    lowPass.frequency.value = Math.max(400, fx.lowPassHz * lp.lofiCutMultiplier);

    const totalReverbMix = Math.max(0, Math.min(1, fx.reverbMix + lp.extraReverbMix));
    const totalReverbDecay = Math.max(fx.reverbDecay, lp.extraReverbDecay);

    const dryGain = offCtx.createGain();
    const wetGain = offCtx.createGain();
    dryGain.gain.value = Math.cos(totalReverbMix * Math.PI * 0.5);
    wetGain.gain.value = Math.sin(totalReverbMix * Math.PI * 0.5) * 1.15;

    const convolver = offCtx.createConvolver();
    convolver.buffer = createReverbImpulse(offCtx, totalReverbDecay);

    const offNoiseHum = offCtx.createBiquadFilter();
    offNoiseHum.type = 'highpass';
    const nr = Math.max(0, Math.min(1, fx.reduceNoise || 0));
    offNoiseHum.frequency.value = nr > 0.01 ? 45 + nr * 95 : 24;

    const offNoiseHiss = offCtx.createBiquadFilter();
    offNoiseHiss.type = 'lowpass';
    offNoiseHiss.frequency.value = nr > 0.01 ? 18500 - nr * 10500 : 19500;

    const offVoiceDry = offCtx.createGain();
    const offVoiceWet = offCtx.createGain();
    const offVoiceSum = offCtx.createGain();
    const iso = Math.max(0, Math.min(1, fx.isolateVoice || 0));
    offVoiceDry.gain.value = Math.max(0.06, 1 - iso * 0.94);
    offVoiceWet.gain.value = iso * 1.12;
    const offVoiceHp = offCtx.createBiquadFilter();
    offVoiceHp.type = 'highpass';
    offVoiceHp.frequency.value = 210;
    const offVoiceMid = offCtx.createBiquadFilter();
    offVoiceMid.type = 'peaking';
    offVoiceMid.frequency.value = 1650;
    offVoiceMid.Q.value = 0.9;
    offVoiceMid.gain.value = 6.0;
    const offVoiceLp = offCtx.createBiquadFilter();
    offVoiceLp.type = 'lowpass';
    offVoiceLp.frequency.value = 5200;

    const offEnhanceWarm = offCtx.createBiquadFilter();
    offEnhanceWarm.type = 'peaking';
    offEnhanceWarm.frequency.value = 220;
    offEnhanceWarm.Q.value = 1.1;
    offEnhanceWarm.gain.value = Math.max(0, Math.min(1, fx.enhanceVoice || 0)) * 2.6;

    const offEnhancePres = offCtx.createBiquadFilter();
    offEnhancePres.type = 'peaking';
    offEnhancePres.frequency.value = 3100;
    offEnhancePres.Q.value = 1.0;
    offEnhancePres.gain.value = Math.max(0, Math.min(1, fx.enhanceVoice || 0)) * 5.8;

    source.connect(pitchShifter.input);
    const compRatio = fx.tapeLink
      ? Math.pow(2, lp.pitchDeltaSemitones / 12)
      : Math.pow(2, (fx.pitchSemitones + lp.pitchDeltaSemitones) / 12) / avgRate;
    pitchShifter.ensureStarted(0, compRatio);

    pitchShifter.output.connect(trimFadeGain);
    trimFadeGain.connect(offNoiseHum);
    offNoiseHum.connect(offNoiseHiss);
    offNoiseHiss.connect(offVoiceDry);
    offVoiceDry.connect(offVoiceSum);
    offNoiseHiss.connect(offVoiceHp);
    offVoiceHp.connect(offVoiceMid);
    offVoiceMid.connect(offVoiceLp);
    offVoiceLp.connect(offVoiceWet);
    offVoiceWet.connect(offVoiceSum);
    offVoiceSum.connect(offEnhanceWarm);
    offEnhanceWarm.connect(offEnhancePres);
    offEnhancePres.connect(bassBoost);
    bassBoost.connect(brightAir);
    stageOut.connect(lowPass);
    lowPass.connect(dryGain);
    lowPass.connect(convolver);
    convolver.connect(wetGain);
    dryGain.connect(offCtx.destination);
    wetGain.connect(offCtx.destination);

    source.start(0, start, span);
    const rendered = await offCtx.startRendering();

    return {
      key,
      buffer: rendered,
      trimStart: start,
      trimEnd: end,
      trimSpan: span,
      scaledDuration,
      stepOutTimes,
    };
  }

  /**
   * Renders the trimmed & faded processed track offline into a 16-bit stereo WAV Blob.
   */
  async exportWavBlob(onProgress?: (pct: number) => void): Promise<Blob> {
    if (!this.buffer) {
      throw new Error('No audio track loaded.');
    }
    onProgress?.(0.1);

    const lp = computeLayeredAudioParams(this.effectLayers);
    const { start, span } = this.getTrimBounds();
    const isCurved = hasNonFlatSpeedCurve(this.fx.speedCurve, this.fx.speedCurvePoints);
    const curve = this.fx.speedCurve ?? 'constant';
    const curveSteps = !isCurved ? 1 : 48;
    const pitchMult = this.fx.tapeLink ? Math.pow(2, this.fx.pitchSemitones / 12) : 1;

    // Integrate exact scaled duration over the speed curve
    let scaledDuration = 0;
    const stepSamples: { outTime: number; speed: number }[] = [];
    const srcStep = span / curveSteps;
    for (let i = 0; i < curveSteps; i++) {
      const norm = (i + 0.5) / curveSteps;
      const spd = isCurved
        ? Math.max(
            0.2,
            evaluateSpeedCurve(curve, norm, this.fx.speed, this.fx.speedCurvePoints)
          )
        : Math.max(0.2, this.fx.speed);
      stepSamples.push({ outTime: scaledDuration, speed: spd });
      scaledDuration += srcStep / (spd * pitchMult);
    }
    const avgRate = Math.max(0.2, span / Math.max(0.05, scaledDuration));

    const totalReverbMix = Math.max(0, Math.min(1, this.fx.reverbMix + lp.extraReverbMix));
    const totalReverbDecay = Math.max(this.fx.reverbDecay, lp.extraReverbDecay);
    const reverbTail =
      totalReverbMix > 0.02 || lp.echoMix > 0.02
        ? Math.min(3.2, Math.max(totalReverbDecay * 0.65, lp.echoMix > 0.02 ? 1.2 : 0))
        : 0.15;
    const totalDuration = scaledDuration + reverbTail;
    const sampleRate = 44100;
    const totalSamples = Math.ceil(totalDuration * sampleRate);

    const offCtx = new OfflineAudioContext(2, totalSamples, sampleRate);

    const source = offCtx.createBufferSource();
    source.buffer = this.buffer;
    if (!isCurved) {
      source.playbackRate.value = this.fx.speed;
    } else {
      const initialSpeed = evaluateSpeedCurve(
        curve,
        0,
        this.fx.speed,
        this.fx.speedCurvePoints
      );
      source.playbackRate.setValueAtTime(initialSpeed, 0);
      for (const pt of stepSamples) {
        source.playbackRate.linearRampToValueAtTime(pt.speed, pt.outTime);
      }
      source.playbackRate.linearRampToValueAtTime(
        evaluateSpeedCurve(curve, 1, this.fx.speed, this.fx.speedCurvePoints),
        scaledDuration
      );
    }
    source.detune.value = this.fx.tapeLink ? this.fx.pitchSemitones * 100 : 0;

    const pitchBuffers = createPitchModBuffers(offCtx);
    const pitchShifter = new DualTapPitchShifter(offCtx, pitchBuffers);

    const trimFadeGain = offCtx.createGain();
    const fadeIn =
      this.fx.fadeInSec > 0.04
        ? Math.min(this.fx.fadeInSec, scaledDuration * 0.45)
        : 0;
    const fadeOut =
      this.fx.fadeOutSec > 0.04
        ? Math.min(this.fx.fadeOutSec, scaledDuration * 0.45)
        : 0;
    if (fadeIn > 0.02) {
      trimFadeGain.gain.setValueAtTime(0.0001, 0);
      trimFadeGain.gain.linearRampToValueAtTime(1, fadeIn);
    } else {
      trimFadeGain.gain.setValueAtTime(1, 0);
    }
    if (fadeOut > 0.02) {
      const fadeOutStart = Math.max(fadeIn, scaledDuration - fadeOut);
      trimFadeGain.gain.setValueAtTime(1, fadeOutStart);
      trimFadeGain.gain.linearRampToValueAtTime(0.0001, scaledDuration);
    }

    const bassBoost = offCtx.createBiquadFilter();
    bassBoost.type = 'lowshelf';
    bassBoost.frequency.value = lp.bassFreqHz;
    bassBoost.gain.value = lp.bassBoostDb;

    const brightAir = offCtx.createBiquadFilter();
    brightAir.type = 'highshelf';
    brightAir.frequency.value = 4200;
    brightAir.gain.value = lp.brightAirDb;

    let stageOut: AudioNode = brightAir;

    if (lp.radioMix > 0.01) {
      const rDry = offCtx.createGain();
      const rWet = offCtx.createGain();
      const rSum = offCtx.createGain();
      rDry.gain.value = Math.max(0.05, 1 - lp.radioMix * 0.9);
      rWet.gain.value = lp.radioMix * 1.15;
      const rHp = offCtx.createBiquadFilter();
      rHp.type = 'highpass';
      rHp.frequency.value = 540;
      const rPk = offCtx.createBiquadFilter();
      rPk.type = 'peaking';
      rPk.frequency.value = 1750;
      rPk.Q.value = 2.1;
      rPk.gain.value = 7.5;
      const rLp = offCtx.createBiquadFilter();
      rLp.type = 'lowpass';
      rLp.frequency.value = 3100;
      const rShaper = offCtx.createWaveShaper();
      rShaper.curve = createRadioDistortionCurve(lp.radioDrive);

      stageOut.connect(rDry);
      rDry.connect(rSum);
      stageOut.connect(rHp);
      rHp.connect(rPk);
      rPk.connect(rLp);
      rLp.connect(rShaper);
      rShaper.connect(rWet);
      rWet.connect(rSum);
      stageOut = rSum;
    }

    if (lp.robotMix > 0.01) {
      const rbDry = offCtx.createGain();
      const rbWet = offCtx.createGain();
      const rbSum = offCtx.createGain();
      const rbMod = offCtx.createGain();
      rbDry.gain.value = 1 - lp.robotMix * 0.85;
      rbWet.gain.value = lp.robotMix * 0.95;
      rbMod.gain.value = 0.2;
      const rbOsc = offCtx.createOscillator();
      rbOsc.type = 'sine';
      rbOsc.frequency.value = lp.robotFreqHz;
      const rbDepth = offCtx.createGain();
      rbDepth.gain.value = 0.85;
      rbOsc.connect(rbDepth);
      rbDepth.connect(rbMod.gain);
      rbOsc.start(0);
      rbOsc.stop(totalDuration);

      stageOut.connect(rbDry);
      rbDry.connect(rbSum);
      stageOut.connect(rbMod);
      rbMod.connect(rbWet);
      rbWet.connect(rbSum);
      stageOut = rbSum;
    }

    if (lp.chorusMix > 0.01) {
      const cDry = offCtx.createGain();
      const cWet = offCtx.createGain();
      const cSum = offCtx.createGain();
      cDry.gain.value = 1;
      cWet.gain.value = lp.chorusMix * 0.55;
      const cDelL = offCtx.createDelay(0.1);
      cDelL.delayTime.value = 0.015;
      const cDelR = offCtx.createDelay(0.1);
      cDelR.delayTime.value = 0.021;
      const cLfo = offCtx.createOscillator();
      cLfo.type = 'sine';
      cLfo.frequency.value = lp.chorusRateHz;
      const cDepthL = offCtx.createGain();
      cDepthL.gain.value = 0.004;
      const cDepthR = offCtx.createGain();
      cDepthR.gain.value = -0.004;
      cLfo.connect(cDepthL);
      cLfo.connect(cDepthR);
      cDepthL.connect(cDelL.delayTime);
      cDepthR.connect(cDelR.delayTime);
      cLfo.start(0);
      cLfo.stop(totalDuration);

      stageOut.connect(cDry);
      cDry.connect(cSum);
      stageOut.connect(cDelL);
      stageOut.connect(cDelR);
      cDelL.connect(cWet);
      cDelR.connect(cWet);
      cWet.connect(cSum);
      stageOut = cSum;
    }

    if (lp.echoMix > 0.01) {
      const eDry = offCtx.createGain();
      const eWet = offCtx.createGain();
      const eSum = offCtx.createGain();
      eDry.gain.value = 1;
      eWet.gain.value = lp.echoMix;
      const eDel = offCtx.createDelay(1.2);
      eDel.delayTime.value = lp.echoTimeSec;
      const eDamp = offCtx.createBiquadFilter();
      eDamp.type = 'lowpass';
      eDamp.frequency.value = 3400;
      const eFb = offCtx.createGain();
      eFb.gain.value = lp.echoFeedback;

      stageOut.connect(eDry);
      eDry.connect(eSum);
      stageOut.connect(eDel);
      eDel.connect(eDamp);
      eDamp.connect(eFb);
      eFb.connect(eDel);
      eDamp.connect(eWet);
      eWet.connect(eSum);
      stageOut = eSum;
    }

    const lowPass = offCtx.createBiquadFilter();
    lowPass.type = 'lowpass';
    lowPass.Q.value = 0.85;
    lowPass.frequency.value = Math.max(400, this.fx.lowPassHz * lp.lofiCutMultiplier);

    const dryGain = offCtx.createGain();
    const wetGain = offCtx.createGain();
    dryGain.gain.value = Math.cos(totalReverbMix * Math.PI * 0.5);
    wetGain.gain.value = Math.sin(totalReverbMix * Math.PI * 0.5) * 1.15;

    const convolver = offCtx.createConvolver();
    convolver.buffer = createReverbImpulse(offCtx, totalReverbDecay);

    const trackBus = offCtx.createGain();
    const compressor = offCtx.createDynamicsCompressor();
    compressor.threshold.value = -10;
    compressor.knee.value = 14;
    compressor.ratio.value = 2.5;
    compressor.attack.value = 0.015;
    compressor.release.value = 0.2;

    const masterGain = offCtx.createGain();
    masterGain.gain.value = this.fx.masterVolume;

    source.connect(pitchShifter.input);
    const compRatio = this.fx.tapeLink
      ? Math.pow(2, lp.pitchDeltaSemitones / 12)
      : Math.pow(2, (this.fx.pitchSemitones + lp.pitchDeltaSemitones) / 12) / avgRate;
    pitchShifter.ensureStarted(0, compRatio);

    const offNoiseHum = offCtx.createBiquadFilter();
    offNoiseHum.type = 'highpass';
    const nr = Math.max(0, Math.min(1, this.fx.reduceNoise || 0));
    offNoiseHum.frequency.value = nr > 0.01 ? 45 + nr * 95 : 24;

    const offNoiseHiss = offCtx.createBiquadFilter();
    offNoiseHiss.type = 'lowpass';
    offNoiseHiss.frequency.value = nr > 0.01 ? 18500 - nr * 10500 : 19500;

    const offVoiceDry = offCtx.createGain();
    const offVoiceWet = offCtx.createGain();
    const offVoiceSum = offCtx.createGain();
    const iso = Math.max(0, Math.min(1, this.fx.isolateVoice || 0));
    offVoiceDry.gain.value = Math.max(0.06, 1 - iso * 0.94);
    offVoiceWet.gain.value = iso * 1.12;
    const offVoiceHp = offCtx.createBiquadFilter();
    offVoiceHp.type = 'highpass';
    offVoiceHp.frequency.value = 210;
    const offVoiceMid = offCtx.createBiquadFilter();
    offVoiceMid.type = 'peaking';
    offVoiceMid.frequency.value = 1650;
    offVoiceMid.Q.value = 0.9;
    offVoiceMid.gain.value = 6.0;
    const offVoiceLp = offCtx.createBiquadFilter();
    offVoiceLp.type = 'lowpass';
    offVoiceLp.frequency.value = 5200;

    const offEnhanceWarm = offCtx.createBiquadFilter();
    offEnhanceWarm.type = 'peaking';
    offEnhanceWarm.frequency.value = 220;
    offEnhanceWarm.Q.value = 1.1;
    offEnhanceWarm.gain.value = Math.max(0, Math.min(1, this.fx.enhanceVoice || 0)) * 2.6;

    const offEnhancePres = offCtx.createBiquadFilter();
    offEnhancePres.type = 'peaking';
    offEnhancePres.frequency.value = 3100;
    offEnhancePres.Q.value = 1.0;
    offEnhancePres.gain.value = Math.max(0, Math.min(1, this.fx.enhanceVoice || 0)) * 5.8;

    pitchShifter.output.connect(trimFadeGain);
    trimFadeGain.connect(offNoiseHum);
    offNoiseHum.connect(offNoiseHiss);
    offNoiseHiss.connect(offVoiceDry);
    offVoiceDry.connect(offVoiceSum);
    offNoiseHiss.connect(offVoiceHp);
    offVoiceHp.connect(offVoiceMid);
    offVoiceMid.connect(offVoiceLp);
    offVoiceLp.connect(offVoiceWet);
    offVoiceWet.connect(offVoiceSum);
    offVoiceSum.connect(offEnhanceWarm);
    offEnhanceWarm.connect(offEnhancePres);
    offEnhancePres.connect(bassBoost);
    bassBoost.connect(brightAir);
    stageOut.connect(lowPass);
    lowPass.connect(dryGain);
    lowPass.connect(convolver);
    convolver.connect(wetGain);
    dryGain.connect(trackBus);
    wetGain.connect(trackBus);
    trackBus.connect(compressor);

    const effectiveVinyl = Math.min(1, this.fx.vinylVolume + lp.lofiVinylBoost);
    if (effectiveVinyl > 0.005) {
      const vBuf = createVinylBuffer(offCtx);
      const vSrc = offCtx.createBufferSource();
      vSrc.buffer = vBuf;
      vSrc.loop = true;
      const vGain = offCtx.createGain();
      vGain.gain.setValueAtTime(effectiveVinyl * 0.72, 0);
      vGain.gain.setValueAtTime(effectiveVinyl * 0.72, Math.max(0, totalDuration - 0.6));
      vGain.gain.linearRampToValueAtTime(0, totalDuration);
      vSrc.connect(vGain);
      vGain.connect(compressor);
      vSrc.start(0);
      vSrc.stop(totalDuration);
    }

    if (this.fx.rainVolume > 0.005) {
      const rBuf = createRainBuffer(offCtx);
      const rSrc = offCtx.createBufferSource();
      rSrc.buffer = rBuf;
      rSrc.loop = true;
      const rGain = offCtx.createGain();
      rGain.gain.setValueAtTime(this.fx.rainVolume * 0.85, 0);
      rGain.gain.setValueAtTime(this.fx.rainVolume * 0.85, Math.max(0, totalDuration - 0.6));
      rGain.gain.linearRampToValueAtTime(0, totalDuration);
      rSrc.connect(rGain);
      rGain.connect(compressor);
      rSrc.start(0);
      rSrc.stop(totalDuration);
    }

    compressor.connect(masterGain);
    masterGain.connect(offCtx.destination);

    source.start(0, start, span);
    onProgress?.(0.35);

    const rendered = await offCtx.startRendering();
    onProgress?.(0.8);

    const wavBlob = encodeWav16Bit(rendered);
    onProgress?.(1.0);
    return wavBlob;
  }

  dispose(): void {
    this.playSeq++;
    this.preRenderSeq++;
    this.stopCurveLoop();
    this.clearPendingTimers();
    if (this.reverbDebounceTimer !== null) {
      window.clearTimeout(this.reverbDebounceTimer);
      this.reverbDebounceTimer = null;
    }
    this.releaseMediaStream();
    this.streamDest = null;
    this.stopTrackSource();
    this.stopCachedSource();
    this.usingCachedSegment = false;
    this.activeCachedSegment = null;
    this.processedCache.clear();
    this.buffer = null;
    this.impulseCache.clear();
    for (const s of [this.vinylSource, this.rainSource]) {
      if (s) {
        try {
          s.stop();
        } catch {
          // Ignore
        }
        s.disconnect();
        s.buffer = null;
      }
    }
    if (this.robotOsc && this.robotStarted) {
      try {
        this.robotOsc.stop();
      } catch {
        // Ignore
      }
    }
    this.robotOsc?.disconnect();
    if (this.chorusLfo && this.chorusStarted) {
      try {
        this.chorusLfo.stop();
      } catch {
        // Ignore
      }
    }
    this.chorusLfo?.disconnect();
    this.robotStarted = false;
    this.chorusStarted = false;
    this.vinylStarted = false;
    this.rainStarted = false;
    this.robotOsc = null;
    this.chorusLfo = null;
    this.vinylSource = null;
    this.rainSource = null;
    this.vinylBuffer = null;
    this.rainBuffer = null;
    this.pitchShifter?.disconnect();
    if (this.ctx) {
      this.ctx.onstatechange = null;
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

function encodeWav16Bit(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataByteSize = length * blockAlign;
  const arrayBuf = new ArrayBuffer(44 + dataByteSize);
  const view = new DataView(arrayBuf);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataByteSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataByteSize, true);

  const ch0 = buffer.getChannelData(0);
  const ch1 = numChannels > 1 ? buffer.getChannelData(1) : ch0;

  let offset = 44;
  for (let i = 0; i < length; i++) {
    const s0 = Math.max(-1, Math.min(1, ch0[i]));
    view.setInt16(offset, s0 < 0 ? s0 * 0x8000 : s0 * 0x7fff, true);
    offset += 2;
    if (numChannels > 1) {
      const s1 = Math.max(-1, Math.min(1, ch1[i]));
      view.setInt16(offset, s1 < 0 ? s1 * 0x8000 : s1 * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuf], { type: 'audio/wav' });
}
