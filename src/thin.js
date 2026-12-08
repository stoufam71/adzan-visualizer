/** n items from list at an even stride, in their original order; all of them when n >= length. */
export function pickEvenly(list, n) {
  if (n >= list.length) return list;
  const step = list.length / n;
  return Array.from({ length: Math.max(0, n) }, (_, i) => list[Math.floor(i * step)]);
}
