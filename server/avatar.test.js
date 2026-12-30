import test from "node:test";
import assert from "node:assert/strict";
import { detectAvatarContentType } from "./avatar.js";

test("avatar validation recognizes PNG, JPEG, and WebP signatures", () => {
  assert.equal(detectAvatarContentType(Buffer.from("89504e470d0a1a0a", "hex")), "image/png");
  assert.equal(detectAvatarContentType(Buffer.from("ffd8ff", "hex")), "image/jpeg");
  assert.equal(detectAvatarContentType(Buffer.from("524946460000000057454250", "hex")), "image/webp");
  assert.equal(detectAvatarContentType(Buffer.from("<svg></svg>")), null);
});
