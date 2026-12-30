import test from "node:test";
import assert from "node:assert/strict";
import { canAccessCompletedSession, roleInRoom } from "./permissions.js";

test("legacy room participants remain study members", () => {
  const room = { members: [{ user: "member-1" }, { user: "supervisor-1", role: "supervisor" }] };

  assert.equal(roleInRoom(room, "member-1"), "member");
  assert.equal(roleInRoom(room, "supervisor-1"), "supervisor");
  assert.equal(roleInRoom(room, "outsider"), undefined);
});

test("only a goal owner or a supervisor can read completed session evidence", () => {
  const completedSession = { user: "member-1", reviewed: true, completed: true };
  const unfinishedSession = { ...completedSession, completed: false };
  const unreviewedSession = { ...completedSession, reviewed: false };

  assert.equal(canAccessCompletedSession("member", "member-1", completedSession), true);
  assert.equal(canAccessCompletedSession("supervisor", "supervisor-1", completedSession), true);
  assert.equal(canAccessCompletedSession("member", "member-2", completedSession), false);
  assert.equal(canAccessCompletedSession("supervisor", "supervisor-1", unfinishedSession), false);
  assert.equal(canAccessCompletedSession("supervisor", "supervisor-1", unreviewedSession), false);
});
