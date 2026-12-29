import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyMetaSignature(rawBody, signatureHeader, appSecret) {
  if (!Buffer.isBuffer(rawBody) || !signatureHeader || !appSecret) return false;
  const match = /^sha256=([a-f0-9]{64})$/i.exec(signatureHeader);
  if (!match) return false;

  const expected = createHmac("sha256", appSecret).update(rawBody).digest();
  const received = Buffer.from(match[1], "hex");
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export function verifyMetaChallenge({ mode, token, challenge }, expectedToken) {
  if (mode !== "subscribe" || !expectedToken || token !== expectedToken || !challenge) {
    return null;
  }
  return String(challenge);
}
