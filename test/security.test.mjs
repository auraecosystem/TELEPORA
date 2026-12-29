import test from "node:test";
import assert from "node:assert/strict";
import { hashPassword, verifyPassword, createOpaqueToken, hashToken } from "../server/security.mjs";

test("password hashes are salted and verify only the correct password", async () => {
  const first = await hashPassword("correct horse battery staple");
  const second = await hashPassword("correct horse battery staple");
  assert.notEqual(first, second);
  assert.equal(await verifyPassword("correct horse battery staple", first), true);
  assert.equal(await verifyPassword("incorrect password", first), false);
  assert.equal(await verifyPassword("correct horse battery staple", "invalid"), false);
});

test("opaque session tokens are high entropy and stored as one-way hashes", () => {
  const token = createOpaqueToken();
  assert.ok(token.length >= 40);
  assert.notEqual(hashToken(token).toString("hex"), token);
  assert.equal(hashToken(token).length, 32);
});
