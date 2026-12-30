import { randomUUID } from "node:crypto";

export const FOCUS_SECONDS = 25 * 60;
export const BREAK_SECONDS = 5 * 60;

export function createTimer() {
  return {
    mode: "focus",
    isRunning: false,
    endAt: null,
    remainingSeconds: FOCUS_SECONDS,
    cycleId: randomUUID(),
  };
}

export function advanceTimer(timer, now = Date.now()) {
  if (!timer.isRunning || !timer.endAt) {
    return false;
  }

  const endAt = new Date(timer.endAt).getTime();
  if (endAt > now) return false;

  const breakEndAt = endAt + BREAK_SECONDS * 1000;
  if (timer.mode === "focus" && breakEndAt > now) {
    timer.mode = "break";
    timer.endAt = new Date(breakEndAt);
    timer.remainingSeconds = Math.ceil((breakEndAt - now) / 1000);
  } else {
    timer.mode = "focus";
    timer.isRunning = false;
    timer.endAt = null;
    timer.remainingSeconds = FOCUS_SECONDS;
    timer.cycleId = randomUUID();
  }

  return true;
}
