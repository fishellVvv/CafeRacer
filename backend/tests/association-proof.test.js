import { describe, expect, it } from "vitest";
import { createAssociationProof, verifyAssociationProof } from "../src/modules/files/association-proof.js";

describe("association proof", () => {
  const secret = "a securely configured secret of at least 32 bytes";
  const context = { userId: "12", fileId: "9007199254740993", kind: "gpx", targetType: "route", targetId: "44" };
  const issued = Date.UTC(2026, 0, 1);

  it("accepts the bound context for less than 60 minutes", () => {
    const proof = createAssociationProof(context, secret, issued);
    expect(verifyAssociationProof(proof, context, secret, issued + 3599999)).toBe(true);
    expect(verifyAssociationProof(proof, context, secret, issued + 3600000)).toBe(false);
    expect(verifyAssociationProof(proof, context, secret, issued - 1000)).toBe(false);
  });

  it("rejects tampering and other identities, files, kinds and targets", () => {
    const proof = createAssociationProof(context, secret, issued);
    expect(verifyAssociationProof(`${proof}x`, context, secret, issued)).toBe(false);
    for (const key of Object.keys(context)) {
      expect(verifyAssociationProof(proof, { ...context, [key]: "other" }, secret, issued)).toBe(false);
    }
    expect(verifyAssociationProof(proof, context, `${secret}other`, issued)).toBe(false);
  });

  it("fails closed for malformed proofs and missing secrets", () => {
    expect(verifyAssociationProof("invalid", context, secret, issued)).toBe(false);
    expect(verifyAssociationProof("a.b", context, "", issued)).toBe(false);
    expect(() => createAssociationProof(context, "short", issued)).toThrow();
  });
});
