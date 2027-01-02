let silence: string | undefined;
/** One second of silence. Played from the press itself, it holds the phone's leave to
 *  make sound until the real sound is ready. */
export function silentSound(): string {
  return (silence ??= URL.createObjectURL(wav(new Float32Array(8000), 8000)));
}

/** Samples as a sound file, made quieter by `gain`. */
export function wav(samples: Float32Array, hz: number, gain = 1): Blob {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const word = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  word(0, "RIFF"); view.setUint32(4, 36 + samples.length * 2, true); word(8, "WAVEfmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, hz, true); view.setUint32(28, hz * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  word(36, "data"); view.setUint32(40, samples.length * 2, true);
  const sound = new Int16Array(view.buffer, 44);
  for (let i = 0; i < samples.length; i++) sound[i] = Math.max(-1, Math.min(1, samples[i] * gain)) * 32767;
  return new Blob([view.buffer as ArrayBuffer], { type: "audio/wav" });
}
