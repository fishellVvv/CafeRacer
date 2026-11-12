import { createHmac, timingSafeEqual } from "node:crypto";

const lifetimeSeconds = 60 * 60;

function signature(payload, secret) {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function createAssociationProof({ userId, fileId, kind, targetType, targetId }, secret, now = Date.now()) {
  if (typeof secret !== "string" || secret.length < 32) throw new Error("Missing association proof secret");
  const issuedAt = Math.floor(now / 1000);
  const payload = Buffer.from(JSON.stringify({ userId, fileId, kind, targetType, targetId, issuedAt, expiresAt: issuedAt + lifetimeSeconds })).toString("base64url");
  return `${payload}.${signature(payload, secret)}`;
}

export function verifyAssociationProof(proof, expected, secret, now = Date.now()) {
  if (typeof secret !== "string" || secret.length < 32 || typeof proof !== "string" || proof.length > 2048) return false;
  const parts = proof.split(".");
  if (parts.length !== 2 || !/^[A-Za-z0-9_-]+$/u.test(parts[0]) || !/^[A-Za-z0-9_-]+$/u.test(parts[1])) return false;
  const actual = Buffer.from(parts[1], "utf8");
  const expectedSignature = Buffer.from(signature(parts[0], secret), "utf8");
  if (actual.length !== expectedSignature.length || !timingSafeEqual(actual, expectedSignature)) return false;
  try {
    const data = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    const time = Math.floor(now / 1000);
    return ["userId", "fileId", "kind", "targetType", "targetId"].every(key => typeof data[key] === "string" && data[key] === expected[key]) &&
      Number.isSafeInteger(data.issuedAt) && Number.isSafeInteger(data.expiresAt) &&
      data.issuedAt <= time && data.expiresAt === data.issuedAt + lifetimeSeconds && time < data.expiresAt;
  } catch {
    return false;
  }
}
