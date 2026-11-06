import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ApiHealthStatus from "./ApiHealthStatus.jsx";

let queryClient;

beforeEach(() => {
  queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
});

afterEach(() => { queryClient.clear(); });

function renderStatus() {
  return render(
    <QueryClientProvider client={queryClient}>
      <ApiHealthStatus />
    </QueryClientProvider>,
  );
}

describe("API health status", () => {
  it("shows loading until the request succeeds", async () => {
    let resolveRequest;
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => new Promise((resolve) => {
      resolveRequest = resolve;
    })));
    renderStatus();

    expect(screen.getByRole("status")).toHaveTextContent("Estado de la API: Conectando...");
    resolveRequest(Response.json({ status: "ok" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Estado de la API: ok"));
  });

  it("shows a connection error without retrying a failed request", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);
    renderStatus();

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Estado de la API: Error de conexión"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(queryClient.getQueryState(["diagnostics", "health"]).status).toBe("error");
  });

  it("shows an error when the JSON does not contain a valid status", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({})));
    renderStatus();

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Estado de la API: Error de conexión"));
  });

  it("aborts a pending fetch when the component unmounts", async () => {
    let requestSignal;
    vi.stubGlobal("fetch", vi.fn().mockImplementation((_url, { signal }) => {
      requestSignal = signal;
      return new Promise((_resolve, reject) => {
        signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
      });
    }));
    const { unmount } = renderStatus();

    expect(requestSignal.aborted).toBe(false);
    unmount();
    expect(requestSignal.aborted).toBe(true);
    await waitFor(() => expect(queryClient.getQueryState(["diagnostics", "health"]).fetchStatus).toBe("idle"));
  });
});
