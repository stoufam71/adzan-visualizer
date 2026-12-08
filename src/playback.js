// Pure simulation clock: minutes since t0, advanced by real time at `speed`x. No DOM.
export const DAY_MINUTES = 1440;
const MAX_DELTA_MS = 250; // a backgrounded tab must not jump hours ahead

/** events: sorted [{time}], t0: Date. Set `playing` and `speed` directly; tick() advances. */
export function createClock(events, t0) {
  let next = 0; // index of the first event not yet reported
  const clock = {
    minute: 0,
    speed: 480,
    playing: false,
    ended: false,
    reset() {
      Object.assign(clock, { minute: 0, playing: false, ended: false });
      next = 0;
    },
    /** Returns the events crossed since the last tick, and ended: true on the tick that reaches the day's end. */
    tick(realDeltaMs) {
      const result = { crossed: [], ended: false };
      if (!clock.playing) return result;
      clock.minute = Math.min(DAY_MINUTES, clock.minute + (Math.min(realDeltaMs, MAX_DELTA_MS) / 60000) * clock.speed);
      while (next < events.length && (events[next].time - t0) / 60000 < clock.minute) result.crossed.push(events[next++]);
      if (clock.minute === DAY_MINUTES) {
        Object.assign(clock, { playing: false, ended: true });
        result.ended = true;
      }
      return result;
    },
  };
  return clock;
}
