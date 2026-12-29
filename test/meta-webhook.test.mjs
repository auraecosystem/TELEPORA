import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { verifyMetaChallenge, verifyMetaSignature } from "../server/meta-webhook.mjs";

test("accepts a valid Meta SHA-256 signature", () => {
  const body = Buffer.from(JSON.stringify({ object: "page", entry: [] }));
  const secret = "test-secret";
  const signature = "sha256=" + createHmac("sha256", secret).update(body).digest("hex");
  assert.equal(verifyMetaSignature(body, signature, secret), true);
});

test("rejects invalid signatures and missing secrets", () => {
  const body = Buffer.from("{}");
  assert.equal(verifyMetaSignature(body, "sha256=" + "0".repeat(64), "secret"), false);
  assert.equal(verifyMetaSignature(body, null, "secret"), false);
  assert.equal(verifyMetaSignature(body, "sha256=" + "0".repeat(64), ""), false);
});

test("accepts only a matching webhook subscription challenge", () => {
  assert.equal(verifyMetaChallenge({
    mode: "subscribe", token: "verify-me", challenge: "12345"
  }, "verify-me"), "12345");
  assert.equal(verifyMetaChallenge({
    mode: "subscribe", token: "wrong", challenge: "12345"
  }, "verify-me"), null);
  assert.equal(verifyMetaChallenge({
    mode: "unsubscribe", token: "verify-me", challenge: "12345"
  }, "verify-me"), null);
});
