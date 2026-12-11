const SPEED_OF_SOUND = 60;
const MAX_DELAY = 3;

let ctx: AudioContext | null = null;

/** Browsers only allow audio after a gesture, so the context starts on the first pointerdown. */
export function enableThunderOnFirstGesture(): void {
  window.addEventListener(
    'pointerdown',
    () => {
      if (typeof AudioContext === 'undefined') return;
      ctx ??= new AudioContext();
      void ctx.resume();
    },
    { once: true },
  );
}

/** A synthesized rumble, delayed by how far away the strike was. */
export function playThunder(distance: number): void {
  if (!ctx || ctx.state !== 'running') return;
  const delay = Math.min(distance / SPEED_OF_SOUND, MAX_DELAY);
  const length = 2.5;
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * length), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    // Brown noise: integrated white noise sounds like a low rumble.
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    data[i] = last * 3.5;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 400 - Math.min(distance, 100) * 2;
  const gain = ctx.createGain();
  const start = ctx.currentTime + delay;
  const loudness = Math.max(0.25, 1 - distance / 150);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(loudness, start + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.001, start + length);
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(start);
}
