import assert from "node:assert/strict";
import test from "node:test";
import { advanceTimer, BREAK_SECONDS, createTimer, FOCUS_SECONDS } from "./timer.js";

test("a running timer does not advance before its saved end time", () => {
  const timer = { ...createTimer(), isRunning: true, endAt: new Date(5000) };

  assert.equal(advanceTimer(timer, 4999), false);
  assert.equal(timer.mode, "focus");
});

test("an expired focus timer starts a five-minute break without changing the cycle", () => {
  const timer = { ...createTimer(), isRunning: true, endAt: new Date(5000) };
  const cycleId = timer.cycleId;

  assert.equal(advanceTimer(timer, 5000), true);
  assert.equal(timer.mode, "break");
  assert.equal(timer.remainingSeconds, BREAK_SECONDS);
  assert.equal(timer.endAt.getTime(), 305000);
  assert.equal(timer.cycleId, cycleId);
  assert.equal(timer.isRunning, true);
});

test("a late focus timer keeps the original break deadline", () => {
  const timer = { ...createTimer(), isRunning: true, endAt: new Date(5000) };

  assert.equal(advanceTimer(timer, 65000), true);
  assert.equal(timer.mode, "break");
  assert.equal(timer.endAt.getTime(), 305000);
  assert.equal(timer.remainingSeconds, 240);
});

test("a focus and break that elapsed while offline advance to a fresh focus cycle", () => {
  const timer = { ...createTimer(), isRunning: true, endAt: new Date(5000) };
  const cycleId = timer.cycleId;

  assert.equal(advanceTimer(timer, 305000), true);
  assert.equal(timer.mode, "focus");
  assert.equal(timer.isRunning, false);
  assert.equal(timer.endAt, null);
  assert.equal(timer.remainingSeconds, FOCUS_SECONDS);
  assert.notEqual(timer.cycleId, cycleId);
});

test("an expired break starts a fresh, paused focus cycle", () => {
  const timer = {
    ...createTimer(),
    mode: "break",
    isRunning: true,
    endAt: new Date(5000),
    remainingSeconds: 1,
  };
  const cycleId = timer.cycleId;

  assert.equal(advanceTimer(timer, 5000), true);
  assert.equal(timer.mode, "focus");
  assert.equal(timer.remainingSeconds, FOCUS_SECONDS);
  assert.equal(timer.endAt, null);
  assert.equal(timer.isRunning, false);
  assert.notEqual(timer.cycleId, cycleId);
});
