import { createSignal, onCleanup } from "solid-js";

// Dynamic tick: 1s under 24h remaining, 5min over. Shared module-state so the
// page runs at most one interval no matter how many LiveTimers are mounted.
let dynamicTickSignal: (() => number) | null = null;
let dynamicIntervalId: ReturnType<typeof setInterval> | null = null;
let dynamicSubscriberCount = 0;
let currentInterval = 1000;

export function getDynamicTick(
  startSec: number,
  endSec: number | null,
  overdue: boolean,
): () => number {
  if (!dynamicTickSignal) {
    const [tick, setTick] = createSignal(Date.now());
    dynamicTickSignal = tick;

    const updateInterval = () => {
      const nowSec = Math.floor(Date.now() / 1000);
      const HOURS_24 = 24 * 3600;
      let newInterval = 1000;
      if (nowSec <= startSec) {
        const rem = startSec - nowSec;
        newInterval = rem > HOURS_24 ? 300000 : 1000;
      } else if (endSec !== null && nowSec < endSec) {
        const rem = endSec - nowSec;
        newInterval = rem > HOURS_24 ? 300000 : 1000;
      } else if (endSec !== null && nowSec >= endSec && overdue) {
        const od = nowSec - endSec;
        newInterval = od > HOURS_24 ? 300000 : 1000;
      }
      if (newInterval !== currentInterval) {
        currentInterval = newInterval;
        if (dynamicIntervalId) clearInterval(dynamicIntervalId);
        dynamicIntervalId = setInterval(() => {
          setTick(Date.now());
          updateInterval();
        }, currentInterval);
      }
    };

    dynamicIntervalId = setInterval(() => {
      setTick(Date.now());
      updateInterval();
    }, currentInterval);
  }

  dynamicSubscriberCount++;

  onCleanup(() => {
    dynamicSubscriberCount--;
    if (dynamicSubscriberCount === 0 && dynamicIntervalId) {
      clearInterval(dynamicIntervalId);
      dynamicIntervalId = null;
      dynamicTickSignal = null;
      currentInterval = 1000;
    }
  });

  return dynamicTickSignal;
}

// Slow tick: 10s, for progress and scenario updates that do not need 1s accuracy.
let slowTickSignal: (() => number) | null = null;
let slowIntervalId: ReturnType<typeof setInterval> | null = null;
let slowSubscriberCount = 0;

export function getSlowTick(): () => number {
  if (!slowTickSignal) {
    const [tick, setTick] = createSignal(Date.now());
    slowTickSignal = tick;
    slowIntervalId = setInterval(() => setTick(Date.now()), 10000);
  }
  slowSubscriberCount++;
  onCleanup(() => {
    slowSubscriberCount--;
    if (slowSubscriberCount === 0 && slowIntervalId) {
      clearInterval(slowIntervalId);
      slowIntervalId = null;
      slowTickSignal = null;
    }
  });
  return slowTickSignal;
}
