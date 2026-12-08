// Zero-count minutes among the first n, merged into inclusive [start, end] ranges.
function silentRanges(counts, n) {
  const ranges = [];
  for (let i = 0; i < n; i++) {
    if (counts[i] !== 0) continue;
    const last = ranges.at(-1);
    if (last && last[1] === i - 1) last[1] = i;
    else ranges.push([i, i]);
  }
  return ranges;
}

const longest = ranges => Math.max(0, ...ranges.map(([a, b]) => b - a + 1));
const total = ranges => ranges.reduce((sum, [a, b]) => sum + b - a + 1, 0);

export function tally(counts, elapsed) {
  const silent = silentRanges(counts, elapsed);
  return { elapsed, covered: elapsed - total(silent), longestSilence: longest(silent) };
}

export function verdict(counts) {
  const silent = silentRanges(counts, counts.length);
  return { allCovered: silent.length === 0, silent, silentMinutes: total(silent), longestSilence: longest(silent) };
}
