import { beforeEach, expect, it, vi } from "vitest";
vi.mock("@vercel/blob", () => ({ list: vi.fn(), head: vi.fn(), del: vi.fn(), put: vi.fn(), get: vi.fn() }));
import { list, head, del, put, get } from "@vercel/blob";
import { privateBlobStorage } from "../src/modules/files/blob-storage.js";

beforeEach(() => { vi.resetAllMocks(); });
it("lists only the upload prefix with a bound and the explicit local token", async () => {
  const env = { CAFERACER_BLOB_LOCAL_READ_WRITE_TOKEN: "fake-local", BLOB_READ_WRITE_TOKEN: "fake-production" };
  list.mockResolvedValue({ blobs: [{ pathname: "uploads/test", url: "private-url", uploadedAt: new Date(0), etag: '"safe"', downloadUrl: "not-needed" }], hasMore: true });
  const page = await privateBlobStorage(env).listObjects(5);
  expect(list).toHaveBeenCalledWith({ token: "fake-local", prefix: "uploads/", limit: 5, mode: "expanded" });
  expect(page.hasMore).toBe(true); expect(page.items[0]).not.toHaveProperty("downloadUrl");
  expect(del).not.toHaveBeenCalled(); expect(put).not.toHaveBeenCalled(); expect(get).not.toHaveBeenCalled();
});
it("retains the canonical private URL for internal ownership checks", async () => {
  const metadata = { pathname: "uploads/test", url: "private-url", uploadedAt: new Date(0), etag: '"safe"' };
  head.mockResolvedValue(metadata); expect(await privateBlobStorage({ CAFERACER_BLOB_LOCAL_READ_WRITE_TOKEN: "fake-local" }).metadata(metadata.pathname)).toEqual(metadata);
});
it("never falls back to the production credential for local inventory", async () => {
  await expect(privateBlobStorage({ BLOB_READ_WRITE_TOKEN: "fake-production" }).listObjects(5)).rejects.toMatchObject({ status: 503 });
  expect(list).not.toHaveBeenCalled(); expect(del).not.toHaveBeenCalled();
});
it("retains conditional removal for the existing registered-file mechanism using simulated storage", async () => {
  await privateBlobStorage({ CAFERACER_BLOB_LOCAL_READ_WRITE_TOKEN: "fake-local" }).remove("uploads/test", '"safe"');
  expect(del).toHaveBeenCalledWith("uploads/test", { token: "fake-local", ifMatch: '"safe"' });
  del.mockClear(); await expect(privateBlobStorage({ CAFERACER_BLOB_LOCAL_READ_WRITE_TOKEN: "fake-local" }).remove("uploads/test", "*")).rejects.toThrow();
  expect(del).not.toHaveBeenCalled();
});
