import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@vercel/blob", () => ({ put: vi.fn() }));
import { put } from "@vercel/blob";
import { privateBlobStorage } from "../src/modules/files/blob-storage.js";

describe("private Blob adapter", () => {
  beforeEach(() => vi.clearAllMocks());
  it("uses a private object, a non-overwriting pathname and the selected environment token", async () => {
    put.mockResolvedValueOnce({ pathname: "uploads/opaque" });
    const storage = privateBlobStorage({ VERCEL_ENV: "preview", CAFERACER_BLOB_PREVIEW_READ_WRITE_TOKEN: "preview-token", BLOB_READ_WRITE_TOKEN: "production-token" });
    await expect(storage.upload("uploads/opaque", Buffer.from("x"), "image/png")).resolves.toBe("uploads/opaque");
    expect(put).toHaveBeenCalledWith("uploads/opaque", expect.any(Buffer), {
      access: "private", token: "preview-token", contentType: "image/png", addRandomSuffix: false, allowOverwrite: false,
    });
  });
  it("does not fall back to production credentials in preview or local development", async () => {
    for (const env of [{ VERCEL_ENV: "preview" }, {}]) {
      await expect(privateBlobStorage({ ...env, BLOB_READ_WRITE_TOKEN: "production-token" }).upload("uploads/x", Buffer.from("x"), "image/png"))
        .rejects.toMatchObject({ status: 503 });
    }
    expect(put).not.toHaveBeenCalled();
  });
});
