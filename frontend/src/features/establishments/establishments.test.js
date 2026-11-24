import { describe, expect, it, vi } from "vitest";
import { getEstablishments } from "./establishments.js";

const item = { id: "9223372036854775807", tradeName: "Local ficticio", address: "Dirección ficticia",
  latitude: 40.416775, longitude: -3.70379, description: null, services: [] };
const service = { id: "9007199254740997", type: { id: "9007199254740995", name: "Cafetería" }, available: false };

describe("public establishments HTTP access", () => {
  it("uses fetch, the relative URL, Accept and the exact cancellation signal", async () => {
    const signal = new AbortController().signal;
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ items: [item] }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(getEstablishments({ signal })).resolves.toEqual({ items: [item] });
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith("/api/v1/establishments", {
      headers: { Accept: "application/json" }, signal,
    });
  });

  it("preserves backend order and string identifiers, without forwarding extra data", async () => {
    const second = { ...item, id: "1", tradeName: "Alfa", description: "Párrafo uno.\n\nPárrafo dos.",
      services: [service, { ...service, id: "2", available: true }] };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ items: [
      { ...item, privateField: "excluded" },
      { ...second, services: second.services.map(entry => ({
        ...entry, privateField: "excluded", type: { ...entry.type, privateField: "excluded" },
      })) },
    ] })));
    await expect(getEstablishments({})).resolves.toEqual({ items: [item, second] });
  });

  it("accepts an empty collection", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ items: [] })));
    await expect(getEstablishments({})).resolves.toEqual({ items: [] });
  });

  it.each([null, [], {}, { items: null }, { items: {} }, { items: [null] },
    { items: [item, item] }, { items: [{ ...item, tradeName: " " }] },
    { items: [{ ...item, address: null }] }, { items: [{ ...item, latitude: "40.416775" }] },
    { items: [{ ...item, latitude: 91 }] }, { items: [{ ...item, longitude: -181 }] },
    { items: [{ ...item, longitude: null }] },
    { items: [{ ...item, description: undefined }] }, { items: [{ ...item, description: " " }] },
    { items: [{ ...item, services: undefined }] }, { items: [{ ...item, services: null }] },
    { items: [{ ...item, services: [service, service] }] },
    { items: [{ ...item, services: [{ ...service, available: "false" }] }] },
    { items: [{ ...item, services: [{ ...service, type: { ...service.type, id: 1 } }] }] },
  ])("rejects an invalid response: %j", async (data) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(data)));
    await expect(getEstablishments({})).rejects.toThrow("Respuesta de la API no válida.");
  });

  it.each([1, "", "0", "01", "-1", "+1", "1.0", "1\n", "١", "9223372036854775808"])(
    "rejects an unsafe or invalid identifier %j", async (id) => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ items: [{ ...item, id }] })));
      await expect(getEstablishments({})).rejects.toThrow("Respuesta de la API no válida.");
    },
  );

  it("recognizes Problem Details without retaining its sensitive fields", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ type: "about:blank",
      title: "private-marker", status: 503, detail: "SELECT private-marker", stack: "private-marker" },
    { status: 503, headers: { "Content-Type": "application/problem+json" } })));
    const error = await getEstablishments({}).catch((error) => error);
    expect(error.name).toBe("ApiProblemError");
    expect(error.message).not.toContain("private-marker");
    expect(JSON.stringify(error)).not.toContain("private-marker");
  });

  it("treats an invalid Problem Details body as an HTTP failure", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ items: [] },
      { status: 500, headers: { "Content-Type": "application/problem+json" } })));
    await expect(getEstablishments({})).rejects.toThrow("No se ha podido cargar");
  });

  it("does not interpret an unsuccessful HTTP response as an empty result", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("private-marker", { status: 502 })));
    await expect(getEstablishments({})).rejects.toThrow("No se ha podido cargar");
  });

  it("rejects successful non-JSON responses", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>not JSON</html>")));
    await expect(getEstablishments({})).rejects.toThrow("Respuesta de la API no válida.");
  });

  it("propagates JSON parsing errors", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("broken JSON",
      { headers: { "Content-Type": "application/json" } })));
    await expect(getEstablishments({})).rejects.toBeInstanceOf(SyntaxError);
  });

  it.each([new TypeError("Network failure"), new DOMException("Aborted", "AbortError")])(
    "propagates network and cancellation errors", async (error) => {
      vi.stubGlobal("fetch", vi.fn().mockRejectedValue(error));
      await expect(getEstablishments({})).rejects.toBe(error);
    },
  );
});
