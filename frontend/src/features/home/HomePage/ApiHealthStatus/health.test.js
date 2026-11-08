import { describe, expect, it, vi } from "vitest";
import { getApiHealth } from "./health.js";

describe("health HTTP request", () => {
  it("uses the relative endpoint, JSON Accept header and cancellation signal", async () => {
    const signal = new AbortController().signal;
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ status: "ok" }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getApiHealth({ signal })).resolves.toEqual({ status: "ok" });
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith("/api/v1/health", {
      headers: { Accept: "application/json" },
      signal,
    });
  });

  it("rejects unsuccessful HTTP responses before parsing their bodies", async () => {
    const json = vi.fn();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, json }));

    await expect(getApiHealth({})).rejects.toThrow("Error HTTP");
    expect(json).not.toHaveBeenCalled();
  });

  it.each([null, [], {}, { status: 1 }, { status: "   " }])(
    "rejects an invalid response structure: %j",
    async (data) => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(data)));
      await expect(getApiHealth({})).rejects.toThrow("Respuesta de la API no válida");
    },
  );

  it("propagates JSON parsing errors", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("not JSON")));
    await expect(getApiHealth({})).rejects.toBeInstanceOf(SyntaxError);
  });

  it("propagates network failures", async () => {
    const error = new TypeError("Network unavailable");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(error));
    await expect(getApiHealth({})).rejects.toBe(error);
  });
});
