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
  // Align in order. A comma may go unspoken and a voice may pause at a
  // breath without a comma. Skipping either is preferable to shifting a line.
  let quiet = 0;
  const positions = gaps.map(g => {
    const pos = g.start - start - quiet;
    quiet += g.end - g.start;
    return pos;
  });
  const spoken = Math.max(0.01, end - start - quiet);
  const anchors = new Map<number,Gap>();
  const n = breaks.length, m = gaps.length;
  if (n && m && n * m < 500000) {
    const dir = new Uint8Array((n + 1) * (m + 1));
    let prev = new Float64Array(m + 1);
    for (let i = 1; i <= n; i++) {
      const next = new Float64Array(m + 1);
      const b = breaks[i-1];
      const expected = spoken * weights[b] / weights[words.length];
      const strong = /[.?!]/.test(words[b-1]);
      for (let j = 1; j <= m; j++) {
        const gap = gaps[j-1], length = gap.end - gap.start;
        const distance = Math.abs(positions[j-1] - expected);
        const score = 1.0 + Math.min(0.55, length) + (strong && length >= 0.28 ? .5 : 0)
          - distance / Math.max(.55, Math.sqrt(spoken)*.14);
        const paired = prev[j-1] + score;
        next[j] = Math.max(prev[j], next[j-1], paired);
        dir[i*(m+1)+j] = next[j] === paired ? 1 : next[j] === prev[j] ? 2 : 3;
      }
      prev = next;
    }
    for (let i=n, j=m; i && j;) {
      const step = dir[i*(m+1)+j];
      if (step===1) anchors.set(breaks[--i], gaps[--j]);
      else if (step===2) i--;
      else j--;
    }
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
