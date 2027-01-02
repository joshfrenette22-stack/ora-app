// Cloud clips contain audio without word marks. Match punctuation to actual
// pauses, then estimate only the words between those anchors. All times are
// seconds on the decoded clip's clock, including its leading silence.
type Gap = { start: number; end: number };
export type Timing = { starts: number[]; end: number };

export function speechBounds(audio: AudioBuffer, seconds: number) {
  const samples = audio.getChannelData(0);
  const size = Math.max(1, Math.round(audio.sampleRate / 100)); // 10 ms energy windows
  const energy = [];
  let peak = 0;
  for (let i = 0; i < samples.length; i += size) {
    let value = 0;
    for (let j = i; j < Math.min(samples.length, i + size); j++) value += samples[j] ** 2;
    energy.push(value);
    peak = Math.max(peak, value);
  }
  const dt = seconds * size / samples.length;
  const gaps: Gap[] = [];
  let first = -1, last = -1;
  for (let i = 0; i < energy.length; i++) {
    if (energy[i] <= peak * 0.045 ** 2) continue;
    if (first < 0) first = i;
    if (last >= 0 && (i - last - 1) * dt >= 0.095) {
      gaps.push({start: (last + 1) * dt, end: i * dt});
    }
    last = i;
  }
  return {start: Math.max(0, first * dt), end: last < 0 ? seconds : Math.min(seconds, (last + 1) * dt), gaps};
}

// Longer and stressed words take more time than articles and prepositions.
function weight(token: string) {
  const word = token.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!word) return 0.02;
  const syllables = word.replace(/e$/, "").match(/[aeiouy]+/g)?.length || 1;
  const weak = /^(a|an|the|to|of|in|and|is|as|it|us|for|on|be|at|his|thy|my|or|who|our)$/i.test(word);
  return (weak ? 0.68 : 1) * (0.45 + Math.min(10, word.length) * 0.112 + (syllables - 1) * 0.29);
}

export function timings(text: string, seconds: number, bounds?: ReturnType<typeof speechBounds>): Timing {
  const {start, end, gaps} = bounds ?? {start: 0, end: seconds, gaps: []};
  const words = text.match(/\S+/g) ?? [];
  const weights = [0], breaks: number[] = [];
  for (const [i, word] of words.entries()) {
    weights.push(weights[i] + weight(word));
    if (i + 1 < words.length && /[.,;:!?—]["”’')\]]*$/.test(word)) breaks.push(i + 1);
  }
  const starts: number[] = [];
  if (!words.length) return {starts,end};
  // Match stops in the text to quiet in the sound, in order. A comma may go unspoken and
  // a voice may breathe without one, so either can be passed over, at a cost. Each match is
  // judged by how long the words since the last match should take, so one that is a little
  // out can't push everything after it out too.
  let quiet = 0;
  const voiced = gaps.map(g => { // voiced seconds before each gap
    const at = g.start - start - quiet;
    quiet += g.end - g.start;
    return at;
  });
  const spoken = Math.max(0.01, end - start - quiet);
  const pace = spoken / weights[words.length];
  const anchors = new Map<number,Gap>();
  const n = breaks.length, m = gaps.length;
  if (n && m && n * m < 200000) {
    const BREAKS = 7, GAPS = 12; // how many of each may be passed over at once
    const skipBreak = [0], skipGap = [0];
    for (const b of breaks) skipBreak.push(skipBreak[skipBreak.length-1] + (/[.?!]/.test(words[b-1]) ? 2 : 0.5));
    for (const g of gaps) skipGap.push(skipGap[skipGap.length-1] + Math.min(2, (g.end - g.start) * 5));
    const wide = m + 2;
    const best = new Float64Array((n + 2) * wide).fill(Infinity);
    const from = new Int32Array((n + 2) * wide).fill(-1);
    best[0] = 0;
    // Row and column 0 are the start of the sound; the last ones, its end.
    for (let i = 1; i <= n + 1; i++) {
      const close = i === n + 1;
      for (let j = close ? m + 1 : 1; j <= (close ? m + 1 : m); j++) {
        const weightAt = close ? weights[words.length] : weights[breaks[i-1]];
        const voicedAt = close ? spoken : voiced[j-1];
        for (let a = close ? 0 : Math.max(0, i - 1 - BREAKS); a < i; a++) {
          for (let b = close ? 0 : Math.max(0, j - 1 - GAPS); b < j; b++) {
            if ((a === 0) !== (b === 0)) continue;
            const before = best[a*wide+b];
            if (before === Infinity) continue;
            const should = pace * (weightAt - (a ? weights[breaks[a-1]] : 0));
            const took = voicedAt - (b ? voiced[b-1] : 0);
            const cost = before + (took - should) ** 2 / (0.05 * should + 0.02)
              + skipBreak[i-1] - skipBreak[a] + skipGap[j-1] - skipGap[b];
            if (cost < best[i*wide+j]) { best[i*wide+j] = cost; from[i*wide+j] = a*wide+b; }
          }
        }
      }
    }
    for (let at = from[(n+1)*wide+m+1]; at > 0; at = from[at]) anchors.set(breaks[Math.floor(at/wide)-1], gaps[at%wide-1]);
  }
  // Only voiced time advances the cursor, even for an unmatched gap.
  let from = 0, time = start, k = 0;
  for (let to = 1; to <= words.length; to++) {
    const pause = anchors.get(to);
    if (!pause && to !== words.length) continue;
    const limit = pause?.start ?? end;
    while (k < gaps.length && gaps[k].end <= time) k++;
    let active = limit - time;
    for (let j=k; j < gaps.length && gaps[j].start < limit; j++) active -= gaps[j].end - gaps[j].start;
    let skipped = 0;
    for (let w=from; w<to; w++) {
      const t = time + active * (weights[w] - weights[from]) / (weights[to] - weights[from]);
      while (k < gaps.length && gaps[k].start < limit && t + skipped >= gaps[k].start) {
        skipped += gaps[k].end - gaps[k].start;
        k++;
      }
      starts.push(t + skipped);
    }
    time = pause?.end ?? end;
    from = to;
  }
  return {starts,end};
}
