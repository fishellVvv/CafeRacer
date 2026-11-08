import argon2 from "argon2";

// RFC 9106, second recommended profile; node-argon2 generates a random 16-byte salt.
// https://www.rfc-editor.org/rfc/rfc9106.html#section-4
export const passwordOptions = Object.freeze({
  type: argon2.argon2id,
  version: 0x13,
  memoryCost: 65536,
  timeCost: 3,
  parallelism: 4,
  hashLength: 32,
});

export function hashPassword(password) {
  return argon2.hash(password, passwordOptions);
}

export function verifyPassword(hash, password) {
  return argon2.verify(hash, password);
}
