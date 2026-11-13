import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@vercel/blob", () => ({ put: vi.fn(), get: vi.fn(), head: vi.fn(), del: vi.fn() }));
import { del, get, head, put } from "@vercel/blob";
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
  it("reads private objects using the explicit environment credential", async () => {
    const stream = new ReadableStream({ start(controller) { controller.close(); } });
    get.mockResolvedValueOnce({ statusCode: 200, stream });
    const signal = new AbortController().signal;
    const storage = privateBlobStorage({ VERCEL_ENV: "preview", CAFERACER_BLOB_PREVIEW_READ_WRITE_TOKEN: "preview-token" });
    expect(await storage.read("uploads/opaque", { signal })).toBe(stream);
    expect(get).toHaveBeenCalledWith("uploads/opaque", { access: "private", token: "preview-token", abortSignal: signal });
    get.mockResolvedValueOnce(null);
    expect(await privateBlobStorage({ VERCEL_ENV: "production", BLOB_READ_WRITE_TOKEN: "production-token" }).read("missing")).toBeNull();
    expect(get).toHaveBeenLastCalledWith("missing", { access: "private", token: "production-token", abortSignal: undefined });
    get.mockResolvedValueOnce({ statusCode: 200, stream });
    expect(await privateBlobStorage({ CAFERACER_BLOB_LOCAL_READ_WRITE_TOKEN: "local-token" }).read("local")).toBe(stream);
    expect(get).toHaveBeenLastCalledWith("local", { access: "private", token: "local-token", abortSignal: undefined });
    get.mockResolvedValueOnce({ statusCode: 304, stream: null });
    await expect(storage.read("unexpected")).rejects.toThrow("Unexpected private blob response");
  });
  it("refuses production fallback when reading from preview or local", async () => {
    for (const env of [{ VERCEL_ENV: "preview" }, {}])
      await expect(privateBlobStorage({ ...env, BLOB_READ_WRITE_TOKEN: "production-token" }).read("x")).rejects.toMatchObject({ status: 503 });
    expect(get).not.toHaveBeenCalled();
  });
  it("uses explicit environment tokens for metadata and conditional deletion", async () => {
    const uploadedAt = new Date();
    for (const [env, token] of [[{ VERCEL_ENV: "production", BLOB_READ_WRITE_TOKEN: "prod" }, "prod"],
      [{ VERCEL_ENV: "preview", CAFERACER_BLOB_PREVIEW_READ_WRITE_TOKEN: "preview" }, "preview"],
      [{ CAFERACER_BLOB_LOCAL_READ_WRITE_TOKEN: "local" }, "local"]]) {
      head.mockResolvedValueOnce({ pathname: "uploads/a", uploadedAt, etag: "etag", url: "private" });
      const storage = privateBlobStorage(env);
      expect(await storage.metadata("uploads/a")).toEqual({ pathname: "uploads/a", uploadedAt, etag: "etag", url: "private" });
      expect(head).toHaveBeenLastCalledWith("uploads/a", { token });
      await storage.remove("uploads/a", "etag");
      expect(del).toHaveBeenLastCalledWith("uploads/a", { token, ifMatch: "etag" });
      await expect(storage.remove("uploads/a", "")).rejects.toThrow();
      await expect(storage.remove("uploads/a", "*")).rejects.toThrow();
    }
    await expect(privateBlobStorage({ VERCEL_ENV: "preview", BLOB_READ_WRITE_TOKEN: "prod" }).metadata("x")).rejects.toMatchObject({ status: 503 });
  });
});
