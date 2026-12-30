import test from "node:test";
import assert from "node:assert/strict";
import { getNextTownUnlock, getTownSeason, getTownUnlocks } from "./town.js";

test("town decorations unlock at completed-building milestones", () => {
  assert.deepEqual(getTownUnlocks(2).map(({ id }) => id), []);
  assert.deepEqual(getTownUnlocks(3).map(({ id }) => id), ["garden"]);
  assert.deepEqual(getTownUnlocks(10).map(({ id }) => id), ["garden", "path", "lanterns"]);
  assert.equal(getNextTownUnlock(5).id, "path");
  assert.equal(getNextTownUnlock(15), undefined);
});

test("town season follows the UTC calendar quarter", () => {
  assert.equal(getTownSeason(new Date("2026-03-01T00:00:00Z")), "spring");
  assert.equal(getTownSeason(new Date("2026-06-01T00:00:00Z")), "summer");
  assert.equal(getTownSeason(new Date("2026-09-01T00:00:00Z")), "autumn");
  assert.equal(getTownSeason(new Date("2026-12-01T00:00:00Z")), "winter");
});
