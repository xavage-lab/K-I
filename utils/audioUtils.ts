

// Base64 encoding function
export function encode(bytes: Uint8Array): string {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

// Base64 decoding function
export function decode(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

// Decodes raw PCM audio data into an AudioBuffer
export async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

// Creates a WAV file Blob from an AudioBuffer
export function createWavBlob(buffer: AudioBuffer): Blob {
  const numOfChan = buffer.numberOfChannels;
  const EOL = '\r\n';
  const sampleRate = buffer.sampleRate;
  
  // Get the raw PCM data from the first channel
  const channelData = buffer.getChannelData(0);
  const dataLength = channelData.length;

  // Convert float samples to 16-bit PCM
  const pcmData = new Int16Array(dataLength);
  for (let i = 0; i < dataLength; i++) {
    const s = Math.max(-1, Math.min(1, channelData[i]));
    pcmData[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
  }
  
  const bitsPerSample = 16;
  const byteRate = sampleRate * numOfChan * (bitsPerSample / 8);
  const blockAlign = numOfChan * (bitsPerSample / 8);
  const dataSize = dataLength * numOfChan * (bitsPerSample / 8);
  const chunkSize = 36 + dataSize;

  // Create a DataView to write the WAV header
  const wavBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(wavBuffer);

  // RIFF chunk descriptor
  writeString(view, 0, 'RIFF');
  view.setUint32(4, chunkSize, true);
  writeString(view, 8, 'WAVE');
  // "fmt " sub-chunk
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // Sub-chunk1Size for PCM
  view.setUint16(20, 1, true); // AudioFormat 1 for PCM
  view.setUint16(22, numOfChan, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  // "data" sub-chunk
  writeString(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  // Write the PCM data
  for (let i = 0; i < dataLength; i++) {
    view.setInt16(44 + i * 2, pcmData[i], true);
  }

  return new Blob([view], { type: 'audio/wav' });
}

function writeString(view: DataView, offset: number, string: string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}

// --- REFINED SFX V2: Creamy & Meloish ---

const getReadyContext = (ctx: AudioContext | null): AudioContext | null => {
    if (!ctx) return null;
    if (ctx.state === 'suspended') {
        ctx.resume();
    }
    return ctx;
}

// Creamy Thump: A soft, low-frequency sine wave with a hint of noise for texture.
const playCreamyThump = (ctx: AudioContext, now: number, freq: number, vol: number, duration: number) => {
    // Tonal part
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.8, now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);

    // Texture part (Brown Noise)
    const bufferSize = ctx.sampleRate * duration;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + (0.02 * white)) / 1.02;
        lastOut = data[i];
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'lowpass';
    noiseFilter.frequency.setValueAtTime(500, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0, now);
    noiseGain.gain.linearRampToValueAtTime(vol * 0.1, now + 0.01);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noise.connect(noiseFilter).connect(noiseGain).connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration);
}

export function playClickSound(ctx: AudioContext | null) {
  ctx = getReadyContext(ctx);
  if (!ctx) return;
  const now = ctx.currentTime;
  playCreamyThump(ctx, now, 130 + Math.random() * 20, 0.2, 0.15);
}

export function playTypingSound(ctx: AudioContext | null) {
  ctx = getReadyContext(ctx);
  if (!ctx) return;
  const now = ctx.currentTime;
  playCreamyThump(ctx, now, 150 + Math.random() * 40, 0.1, 0.1);
}

// Melodic Toggle: Uses a pleasant major third interval.
export function playToggleSound(ctx: AudioContext | null, isOn: boolean) {
    ctx = getReadyContext(ctx);
    if (!ctx) return;
    const now = ctx.currentTime;
    const baseFreq = 330; // E4
    const onFreq = baseFreq * (5/4); // G#4
    
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isOn ? baseFreq : onFreq, now);
    
    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(isOn ? onFreq : baseFreq, now + 0.05);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.1, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    
    osc.connect(gain).connect(ctx.destination);
    osc2.connect(gain).connect(ctx.destination);
    
    osc.start(now);
    osc.stop(now + 0.05);
    osc2.start(now + 0.05);
    osc2.stop(now + 0.15);
}

// Uplifting Arpeggio for major actions.
export function playActionSound(ctx: AudioContext | null) {
    ctx = getReadyContext(ctx);
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [329.63, 440.00, 523.25]; // E4, A4, C5
    const vol = 0.12;

    freqs.forEach((freq, i) => {
      const startTime = now + i * 0.06;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startTime);
      
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(vol, startTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.2);

      osc.connect(gain).connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + 0.2);
    });
}

// Deep, soft bump for deletion.
export function playDeleteSound(ctx: AudioContext | null) {
    ctx = getReadyContext(ctx);
    if (!ctx) return;
    const now = ctx.currentTime;
    playCreamyThump(ctx, now, 80, 0.3, 0.2);
}

// Softer, more bass-heavy whoosh for panels.
function playWhoosh(ctx: AudioContext, isOpening: boolean) {
    const now = ctx.currentTime;
    const duration = 0.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    gain.connect(ctx.destination);
    
    const bufferSize = Math.round(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + (0.02 * white)) / 1.02; // Brown noise
        lastOut = data[i];
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'lowpass';
    const startFreq = isOpening ? 100 : 800;
    const endFreq = isOpening ? 800 : 100;
    bandpass.frequency.setValueAtTime(startFreq, now);
    bandpass.frequency.exponentialRampToValueAtTime(endFreq, now + duration * 0.9);
      
    noise.connect(bandpass).connect(gain);
    noise.start(now);
    noise.stop(now + duration);
}

export function playOpenPanelSound(ctx: AudioContext | null) {
    ctx = getReadyContext(ctx);
    if (!ctx) return;
    playWhoosh(ctx, true);
}

export function playClosePanelSound(ctx: AudioContext | null) {
    ctx = getReadyContext(ctx);
    if (!ctx) return;
    playWhoosh(ctx, false);
}

// A fluid, watery arpeggio for paste.
export function playPasteSound(ctx: AudioContext | null) {
    ctx = getReadyContext(ctx);
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [440, 660, 880];
    
    freqs.forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.03);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, now + i * 0.03);
      gain.gain.linearRampToValueAtTime(0.1, now + i * 0.03 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.03 + 0.1);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.03);
      osc.stop(now + i * 0.03 + 0.1);
    });
}

// A soft, reversed "swoop" for clearing.
export function playClearSound(ctx: AudioContext | null) {
    ctx = getReadyContext(ctx);
    if (!ctx) return;
    const now = ctx.currentTime;
    playWhoosh(ctx, false); // Reuse the closing whoosh for a consistent feel
}

let lastHoverTime = 0;
// A very subtle, low-frequency hum for hover.
export function playHoverSound(ctx: AudioContext | null) {
    ctx = getReadyContext(ctx);
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - lastHoverTime < 0.1) return; // Throttle
    lastHoverTime = now;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(100, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.02, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);

    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
}

// A soft, bell-like, melodic tick for the slider.
export function playSliderTickSound(ctx: AudioContext | null, value: number) {
    ctx = getReadyContext(ctx);
    if (!ctx) return;
    const now = ctx.currentTime;
    const duration = 0.2;
    // Logarithmic scale for pitch feels more natural
    const baseFreq = 220;
    const topFreq = 880;
    const freq = baseFreq * Math.pow(topFreq / baseFreq, value / 100);
    
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
}

export function playSliderDownSound(ctx: AudioContext | null) {
    ctx = getReadyContext(ctx);
    if (!ctx) return;
    playCreamyThump(ctx, ctx.currentTime, 100, 0.25, 0.1);
}

export function playSliderUpSound(ctx: AudioContext | null) {
    ctx = getReadyContext(ctx);
    if (!ctx) return;
    playCreamyThump(ctx, ctx.currentTime, 160, 0.15, 0.1);
}

// A softer, two-part sound for mode switching.
export function playModeSwitchSound(ctx: AudioContext | null) {
    ctx = getReadyContext(ctx);
    if (!ctx) return;
    const now = ctx.currentTime;
    
    // Part 1: Thump
    playCreamyThump(ctx, now, 110, 0.3, 0.15);

    // Part 2: Melodic confirmation
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now + 0.08);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now + 0.08);
    gain.gain.linearRampToValueAtTime(0.1, now + 0.09);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now + 0.08);
    osc.stop(now + 0.2);
}

// A beautiful, shimmering Major 7th chord for success.
export function playSuccessSound(ctx: AudioContext | null) {
    ctx = getReadyContext(ctx);
    if (!ctx) return;
    const now = ctx.currentTime;
    const volume = 0.1;
    const duration = 0.8;
    // C Major 7th chord
    const freqs = [261.63, 329.63, 392.00, 493.88]; // C4, E4, G4, B4

    freqs.forEach((freq, i) => {
        const startTime = now + i * 0.08;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, startTime);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(volume, startTime + 0.1);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
        osc.connect(gain).connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + duration);
    });
}

// A subtle, low, minor chord for errors. Less jarring.
export function playErrorSound(ctx: AudioContext | null) {
    ctx = getReadyContext(ctx);
    if (!ctx) return;
    const now = ctx.currentTime;
    const duration = 0.5;
    const freqs = [110, 130.81, 164.81]; // A2, C3, E3 - A minor chord

    freqs.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(200, now);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.15, now + 0.05); // Slower attack
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        
        osc.connect(filter).connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + duration);
    });
}

// A fast, ascending arpeggio for loading.
export function playLoadSound(ctx: AudioContext | null) {
    ctx = getReadyContext(ctx);
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [220, 277, 330, 440, 554]; // A3 pentatonic scale

    freqs.forEach((freq, i) => {
        const startTime = now + i * 0.04;
        const osc = ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, startTime);

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(3000, startTime);
        filter.frequency.exponentialRampToValueAtTime(500, startTime + 0.1);
        
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.1, startTime + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.1);

        osc.connect(filter).connect(gain).connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 0.1);
    });
}
